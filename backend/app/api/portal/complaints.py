"""Citizen & Officer Water Complaint Management router with Citizen Confirmation, History, Escalation & Notifications."""

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.portal.auth import ENFORCE_RBAC, decode_token, require_officer
from app.config import get_settings
from app.database.session import get_db
from app.models.entities import (
    ComplaintActionDetail,
    ComplaintStatusHistory,
    InAppNotification,
    PortalUser,
    Village,
    WaterComplaint,
)
from app.services.phase3.ws_manager import ws_manager

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])

ALLOWED_CATEGORIES = {
    "pipe_leak",
    "dry_borewell",
    "tank_low",
    "water_quality",
    "canal_blockage",
    "other",
}

# Exact 6 simple statuses
SIMPLE_STATUSES = {
    "received",
    "assigned",
    "in_progress",
    "awaiting_confirmation",
    "reopened",
    "resolved",
}

STATUS_LABELS = {
    "received": "Received",
    "submitted": "Received",
    "under_review": "Received",
    "assigned": "Assigned",
    "in_progress": "In Progress",
    "awaiting_confirmation": "Awaiting Citizen Confirmation",
    "reopened": "Reopened",
    "resolved": "Resolved",
    "rejected": "Resolved",
}

ALLOWED_PRIORITIES = {"low", "medium", "high", "critical"}
ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

SLA_HOURS_BY_PRIORITY = {
    "critical": 24,
    "high": 48,
    "medium": 72,
    "low": 120,
}

DEPARTMENT_BY_CATEGORY = {
    "pipe_leak": "RWS&S (Rural Water Supply)",
    "dry_borewell": "Groundwater & RWS&S",
    "tank_low": "Minor Irrigation / Gram Panchayat",
    "water_quality": "RWS&S Water Quality Lab",
    "canal_blockage": "Water Resources Dept (WRD)",
    "other": "Gram Panchayat Water Cell",
}


def _normalize_status(raw: str | None) -> str:
    s = (raw or "received").lower().strip()
    if s in {"submitted", "under_review"}:
        return "received"
    if s == "rejected":
        return "resolved"
    return s if s in SIMPLE_STATUSES else "received"


def _optional_user(authorization: Optional[str], db: Session) -> Optional[PortalUser]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        payload = decode_token(authorization.split(" ", 1)[1].strip(), db)
        return db.query(PortalUser).filter(PortalUser.id == payload.get("sub"), PortalUser.is_active.is_(True)).first()
    except Exception:
        return None


def _get_or_create_action(db: Session, complaint_id: int) -> ComplaintActionDetail:
    row = db.query(ComplaintActionDetail).filter(ComplaintActionDetail.complaint_id == complaint_id).first()
    if not row:
        row = ComplaintActionDetail(complaint_id=complaint_id)
        db.add(row)
        db.flush()
    return row


def _log_history(
    db: Session,
    complaint_id: int,
    old_status: Optional[str],
    new_status: str,
    actor_role: str,
    actor_name: str,
    note: Optional[str] = None,
) -> None:
    db.add(
        ComplaintStatusHistory(
            complaint_id=complaint_id,
            old_status=_normalize_status(old_status) if old_status else None,
            new_status=_normalize_status(new_status),
            actor_role=actor_role,
            actor_name=actor_name[:120],
            note=note,
        )
    )


def _notify(
    db: Session,
    complaint: WaterComplaint,
    target_role: str,
    title: str,
    message: str,
    user_id: Optional[int] = None,
) -> None:
    db.add(
        InAppNotification(
            complaint_id=complaint.id,
            user_id=user_id,
            ticket_id=complaint.ticket_id,
            target_role=target_role,
            title=title[:180],
            message=message,
            is_read=False,
        )
    )


async def _save_photo(photo: UploadFile, prefix: str) -> str:
    ext = Path(photo.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTS:
        raise HTTPException(status_code=400, detail="Photo must be jpg, jpeg, png, or webp")
    content = await photo.read()
    if len(content) > get_settings().max_image_bytes:
        raise HTTPException(status_code=413, detail="Photo exceeds max upload size")
    comp_dir = Path(get_settings().upload_dir) / "complaints"
    comp_dir.mkdir(parents=True, exist_ok=True)
    fname = f"{prefix}_{uuid.uuid4().hex[:12]}{ext}"
    full = comp_dir / fname
    full.write_bytes(content)
    return str(full)


def _check_and_escalate_overdue(db: Session, complaint: WaterComplaint, action: Optional[ComplaintActionDetail]) -> tuple[bool, float, int]:
    now = datetime.now(timezone.utc)
    created = complaint.created_at
    if created and created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    pending_hours = round((now - created).total_seconds() / 3600.0, 1) if created else 0.0
    sla_hours = SLA_HOURS_BY_PRIORITY.get(complaint.priority, 72)
    norm_status = _normalize_status(complaint.status)
    is_overdue = (norm_status != "resolved") and pending_hours > sla_hours
    if is_overdue and action is not None and action.supervisor_notified_at is None:
        action.supervisor_notified_at = now
        action.escalated_to = action.escalated_to or "Mandal Supervisor"
        _notify(
            db,
            complaint,
            target_role="supervisor",
            title=f"Overdue Escalation: {complaint.ticket_id}",
            message=f"Complaint '{complaint.title}' exceeded its {sla_hours}h deadline ({pending_hours}h pending). Escalated to {action.escalated_to}. Never auto-resolved.",
        )
        _notify(
            db,
            complaint,
            target_role="officer",
            title=f"Overdue Alert: {complaint.ticket_id}",
            message=f"Complaint '{complaint.title}' is overdue ({pending_hours}h / {sla_hours}h) and escalated to {action.escalated_to}.",
        )
        _log_history(
            db,
            complaint.id,
            norm_status,
            norm_status,
            actor_role="system",
            actor_name="Escalation Monitor",
            note=f"Marked Overdue ({pending_hours}h > {sla_hours}h SLA) and supervisor notified.",
        )
        db.commit()
    return is_overdue, pending_hours, sla_hours


def serialize_complaint(
    c: WaterComplaint,
    db: Session,
    village_name: Optional[str] = None,
    include_history: bool = True,
) -> dict:
    action = db.query(ComplaintActionDetail).filter(ComplaintActionDetail.complaint_id == c.id).first()
    is_overdue, pending_hours, sla_hours = _check_and_escalate_overdue(db, c, action)
    norm_status = _normalize_status(c.status)
    escalation_level = 0
    if is_overdue:
        escalation_level = 2 if pending_hours > sla_hours * 2 else 1
    elif action and action.supervisor_notified_at:
        escalation_level = 1

    history_rows = []
    if include_history:
        rows = (
            db.query(ComplaintStatusHistory)
            .filter(ComplaintStatusHistory.complaint_id == c.id)
            .order_by(ComplaintStatusHistory.created_at.asc())
            .all()
        )
        history_rows = [
            {
                "id": h.id,
                "old_status": h.old_status,
                "new_status": h.new_status,
                "status_label": STATUS_LABELS.get(h.new_status, h.new_status),
                "actor_role": h.actor_role,
                "actor_name": h.actor_name,
                "note": h.note,
                "created_at": h.created_at.isoformat() if h.created_at else None,
            }
            for h in rows
        ]

    return {
        "id": c.id,
        "ticket_id": c.ticket_id,
        "village_id": c.village_id,
        "village_name": village_name,
        "user_id": c.user_id,
        "reporter_name": c.reporter_name,
        "reporter_phone": c.reporter_phone,
        "category": c.category,
        "responsible_department": DEPARTMENT_BY_CATEGORY.get(c.category, "Gram Panchayat Water Cell"),
        "title": c.title,
        "description": c.description,
        "photo_url": f"/uploads/complaints/{Path(c.photo_path).name}" if c.photo_path else None,
        "latitude": c.latitude,
        "longitude": c.longitude,
        "priority": c.priority,
        "status": norm_status,
        "status_label": STATUS_LABELS.get(norm_status, "Received"),
        "sla_hours": sla_hours,
        "pending_hours": pending_hours,
        "is_overdue": is_overdue,
        "escalation_level": escalation_level,
        "escalated_to": action.escalated_to if action else None,
        "supervisor_notified_at": action.supervisor_notified_at.isoformat() if (action and action.supervisor_notified_at) else None,
        "action_taken": action.action_taken if action else None,
        "resolution_photo_url": f"/uploads/complaints/{Path(action.resolution_photo_path).name}" if (action and action.resolution_photo_path) else None,
        "resolution_submitted_at": action.resolution_submitted_at.isoformat() if (action and action.resolution_submitted_at) else None,
        "citizen_confirmed_at": action.citizen_confirmed_at.isoformat() if (action and action.citizen_confirmed_at) else None,
        "citizen_feedback": action.citizen_feedback if action else None,
        "officer_notes": c.officer_notes,
        "assigned_to": c.assigned_to,
        "history": history_rows,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "updated_at": c.updated_at.isoformat() if c.updated_at else None,
    }


@router.post("", status_code=201)
async def create_complaint(
    reporter_name: str = Form(..., min_length=2, max_length=120),
    category: str = Form(...),
    title: str = Form(..., min_length=4, max_length=180),
    description: str = Form(..., min_length=10, max_length=3000),
    village_id: Optional[int] = Form(default=None),
    reporter_phone: Optional[str] = Form(default=None),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    priority: str = Form(default="medium"),
    photo: Optional[UploadFile] = File(default=None),
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if category not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category. Allowed: {sorted(ALLOWED_CATEGORIES)}")
    if priority not in ALLOWED_PRIORITIES:
        priority = "medium"
    if (latitude is not None) != (longitude is not None):
        raise HTTPException(status_code=400, detail="Provide both latitude and longitude or neither")
    if latitude is not None and not (12.0 <= latitude <= 20.0 and 76.0 <= longitude <= 86.0):
        raise HTTPException(status_code=400, detail="Coordinates must lie within Andhra Pradesh bounds")

    current_user = _optional_user(authorization, db)
    photo_path = await _save_photo(photo, "cmp") if (photo and photo.filename) else None

    v_name = None
    if village_id is not None:
        v = db.query(Village).filter(Village.id == village_id).first()
        v_name = v.name if v else None

    ticket = f"AQ-{datetime.now(timezone.utc).strftime('%y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
    row = WaterComplaint(
        ticket_id=ticket,
        village_id=village_id,
        user_id=current_user.id if current_user else None,
        reporter_name=reporter_name.strip(),
        reporter_phone=reporter_phone.strip() if reporter_phone else None,
        category=category,
        title=title.strip(),
        description=description.strip(),
        photo_path=photo_path,
        latitude=latitude,
        longitude=longitude,
        priority=priority,
        status="received",
    )
    db.add(row)
    db.flush()

    _log_history(db, row.id, None, "received", "citizen", reporter_name.strip(), f"Complaint submitted ({ticket}).")
    _notify(
        db,
        row,
        target_role="citizen",
        title=f"Complaint Received: {ticket}",
        message=f"Your complaint '{row.title}' has been submitted with status Received.",
        user_id=current_user.id if current_user else None,
    )
    _notify(
        db,
        row,
        target_role="officer",
        title=f"New Complaint: {ticket}",
        message=f"New {category.replace('_', ' ')} complaint in {v_name or 'village'}: '{row.title}'.",
    )
    db.commit()
    db.refresh(row)

    serialized = serialize_complaint(row, db, v_name)
    ws_manager.broadcast_sync("complaint_created", serialized)
    return serialized


@router.get("/notifications")
def list_notifications(
    target_role: str = Query(default="officer"),
    tickets: Optional[str] = Query(default=None),
    authorization: Optional[str] = Header(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    current_user = _optional_user(authorization, db)
    q = db.query(InAppNotification)
    if target_role == "citizen":
        if current_user and current_user.role == "citizen":
            q = q.filter(InAppNotification.target_role == "citizen", InAppNotification.user_id == current_user.id)
        elif tickets:
            tlist = [t.strip() for t in tickets.split(",") if t.strip()]
            if not tlist:
                return {"unread_count": 0, "items": []}
            q = q.filter(InAppNotification.target_role == "citizen", InAppNotification.ticket_id.in_(tlist))
        else:
            return {"unread_count": 0, "items": []}
    else:
        if not current_user or current_user.role not in {"officer", "admin"}:
            raise HTTPException(
                status_code=403,
                detail="Authorised Officer role required to view officer notifications.",
            )
        q = q.filter(InAppNotification.target_role.in_(["officer", "supervisor"]))

    items = q.order_by(InAppNotification.created_at.desc()).limit(limit).all()
    unread = sum(1 for n in items if not n.is_read)
    return {
        "unread_count": unread,
        "items": [
            {
                "id": n.id,
                "complaint_id": n.complaint_id,
                "ticket_id": n.ticket_id,
                "target_role": n.target_role,
                "title": n.title,
                "message": n.message,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ],
    }


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, db: Session = Depends(get_db)):
    row = db.query(InAppNotification).filter(InAppNotification.id == notification_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Notification not found")
    row.is_read = True
    db.commit()
    return {"id": row.id, "is_read": True}


@router.get("")
def list_complaints(
    village_id: Optional[int] = Query(default=None),
    status: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    mine: bool = Query(default=False),
    tickets: Optional[str] = Query(default=None),
    overdue_only: bool = Query(default=False),
    authorization: Optional[str] = Header(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    current_user = _optional_user(authorization, db)
    q = db.query(WaterComplaint)

    # Strict privacy & RBAC: only officers/admins may list all complaints.
    # Citizens only see their own complaints.
    is_officer = bool(current_user and current_user.role in {"officer", "admin"})
    if not is_officer:
        if current_user and current_user.role == "citizen":
            q = q.filter(WaterComplaint.user_id == current_user.id)
        elif mine and tickets:
            tlist = [t.strip() for t in tickets.split(",") if t.strip()]
            if not tlist:
                return []
            q = q.filter(WaterComplaint.ticket_id.in_(tlist))
        else:
            raise HTTPException(
                status_code=403,
                detail="Authorised Officer role required to view all complaints.",
            )
    elif mine and current_user:
        q = q.filter(WaterComplaint.user_id == current_user.id)

    if village_id is not None:
        q = q.filter(WaterComplaint.village_id == village_id)
    if category:
        q = q.filter(WaterComplaint.category == category)
    if priority:
        q = q.filter(WaterComplaint.priority == priority)

    items = q.order_by(WaterComplaint.created_at.desc()).limit(limit).all()
    villages = {v.id: v.name for v in db.query(Village).all()}
    out = [serialize_complaint(c, db, villages.get(c.village_id)) for c in items]

    if status:
        want = _normalize_status(status)
        out = [c for c in out if c["status"] == want]
    if overdue_only:
        out = [c for c in out if c["is_overdue"]]
    return out


@router.get("/stats")
def complaint_stats(db: Session = Depends(get_db), _officer=Depends(require_officer)):
    items = db.query(WaterComplaint).all()
    by_status: dict[str, int] = {}
    by_category: dict[str, int] = {}
    by_priority: dict[str, int] = {}
    overdue_count = 0
    geo_points = []
    for c in items:
        s = _normalize_status(c.status)
        by_status[s] = by_status.get(s, 0) + 1
        by_category[c.category] = by_category.get(c.category, 0) + 1
        by_priority[c.priority] = by_priority.get(c.priority, 0) + 1
        action = db.query(ComplaintActionDetail).filter(ComplaintActionDetail.complaint_id == c.id).first()
        is_ov, _, _ = _check_and_escalate_overdue(db, c, action)
        if is_ov:
            overdue_count += 1
        if c.latitude is not None and c.longitude is not None:
            geo_points.append({
                "id": c.id,
                "ticket_id": c.ticket_id,
                "title": c.title,
                "category": c.category,
                "priority": c.priority,
                "status": s,
                "latitude": c.latitude,
                "longitude": c.longitude,
            })
    return {
        "total": len(items),
        "overdue_count": overdue_count,
        "by_status": by_status,
        "by_category": by_category,
        "by_priority": by_priority,
        "geotagged_count": len(geo_points),
        "geo_points": geo_points,
    }


class ComplaintUpdateRequest(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    officer_notes: Optional[str] = Field(default=None, max_length=2000)
    assigned_to: Optional[str] = Field(default=None, max_length=120)


@router.patch("/{complaint_id}")
def update_complaint(
    complaint_id: int,
    body: ComplaintUpdateRequest,
    db: Session = Depends(get_db),
    _officer=Depends(require_officer),
):
    row = db.query(WaterComplaint).filter(WaterComplaint.id == complaint_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Complaint not found")

    old_status = _normalize_status(row.status)
    notes_bits = []

    if body.status is not None:
        next_s = _normalize_status(body.status)
        if next_s == "resolved":
            raise HTTPException(
                status_code=400,
                detail="Officers cannot mark a complaint Resolved directly. Submit action taken to move it to Awaiting Citizen Confirmation.",
            )
        row.status = next_s
        notes_bits.append(f"Status set to {STATUS_LABELS[next_s]}")

    if body.priority is not None and body.priority in ALLOWED_PRIORITIES:
        row.priority = body.priority
    if body.officer_notes is not None:
        row.officer_notes = body.officer_notes.strip()
        if body.officer_notes.strip():
            notes_bits.append(body.officer_notes.strip())
    if body.assigned_to is not None and body.assigned_to.strip():
        row.assigned_to = body.assigned_to.strip()
        if old_status == "received" and body.status is None:
            row.status = "assigned"
        notes_bits.append(f"Assigned to {row.assigned_to}")

    row.updated_at = datetime.now(timezone.utc)
    new_status = _normalize_status(row.status)
    _log_history(db, row.id, old_status, new_status, "officer", _officer.full_name if _officer else "Officer", " · ".join(notes_bits) or None)

    if new_status == "assigned":
        _notify(
            db,
            row,
            target_role="citizen",
            title=f"Officer Assigned: {row.ticket_id}",
            message=f"Your complaint '{row.title}' has been assigned to {row.assigned_to or 'an officer'}.",
            user_id=row.user_id,
        )
    elif new_status == "in_progress":
        _notify(
            db,
            row,
            target_role="citizen",
            title=f"Work In Progress: {row.ticket_id}",
            message=f"Progress updated for '{row.title}': {body.officer_notes or 'Field work is underway.'}",
            user_id=row.user_id,
        )

    db.commit()
    db.refresh(row)
    v = db.query(Village).filter(Village.id == row.village_id).first() if row.village_id else None
    serialized = serialize_complaint(row, db, v.name if v else None)
    ws_manager.broadcast_sync("complaint_updated", serialized)
    return serialized


@router.post("/{complaint_id}/action")
async def submit_officer_action(
    complaint_id: int,
    action_taken: str = Form(..., min_length=5, max_length=3000),
    assigned_to: Optional[str] = Form(default=None),
    resolution_photo: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
    _officer=Depends(require_officer),
):
    """Officer submits action taken + optional photo evidence → ALWAYS moves status to Awaiting Citizen Confirmation."""
    row = db.query(WaterComplaint).filter(WaterComplaint.id == complaint_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Complaint not found")

    old_status = _normalize_status(row.status)
    action = _get_or_create_action(db, row.id)
    action.action_taken = action_taken.strip()
    action.resolution_submitted_at = datetime.now(timezone.utc)
    if resolution_photo and resolution_photo.filename:
        action.resolution_photo_path = await _save_photo(resolution_photo, "res")
    if assigned_to and assigned_to.strip():
        row.assigned_to = assigned_to.strip()

    # NEVER mark Resolved directly — MUST await Citizen Confirmation!
    row.status = "awaiting_confirmation"
    row.officer_notes = action_taken.strip()
    row.updated_at = datetime.now(timezone.utc)

    _log_history(
        db,
        row.id,
        old_status,
        "awaiting_confirmation",
        "officer",
        _officer.full_name if _officer else (row.assigned_to or "Officer"),
        f"Action taken submitted (awaiting citizen confirmation): {action_taken.strip()}",
    )
    _notify(
        db,
        row,
        target_role="citizen",
        title=f"Action Taken — Please Confirm: {row.ticket_id}",
        message=f"Officer submitted action for '{row.title}'. Has your problem been solved? Open My Complaints to confirm.",
        user_id=row.user_id,
    )
    db.commit()
    db.refresh(row)
    v = db.query(Village).filter(Village.id == row.village_id).first() if row.village_id else None
    serialized = serialize_complaint(row, db, v.name if v else None)
    ws_manager.broadcast_sync("complaint_updated", serialized)
    return serialized


class CitizenConfirmRequest(BaseModel):
    solved: bool
    feedback: Optional[str] = Field(default=None, max_length=1500)


@router.post("/{complaint_id}/confirm")
def confirm_resolution(
    complaint_id: int,
    body: CitizenConfirmRequest,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    """Citizen answers: 'Has your problem been solved?' -> Resolved or Reopened."""
    row = db.query(WaterComplaint).filter(WaterComplaint.id == complaint_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Complaint not found")

    current_user = _optional_user(authorization, db)
    if ENFORCE_RBAC and current_user and current_user.role == "citizen" and row.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only confirm your own complaints")

    old_status = _normalize_status(row.status)
    if old_status != "awaiting_confirmation":
        raise HTTPException(status_code=400, detail="Complaint is not awaiting citizen confirmation")

    action = _get_or_create_action(db, row.id)
    action.citizen_confirmed_at = datetime.now(timezone.utc)
    if body.feedback and body.feedback.strip():
        action.citizen_feedback = body.feedback.strip()

    actor_name = current_user.full_name if current_user else row.reporter_name
    if body.solved:
        row.status = "resolved"
        _log_history(db, row.id, old_status, "resolved", "citizen", actor_name, body.feedback or "Citizen confirmed: Yes, problem solved.")
        _notify(
            db,
            row,
            target_role="officer",
            title=f"Complaint Resolved: {row.ticket_id}",
            message=f"Citizen confirmed '{row.title}' is solved.",
        )
        _notify(
            db,
            row,
            target_role="citizen",
            title=f"Resolved: {row.ticket_id}",
            message=f"Thank you for confirming. Your complaint '{row.title}' is now marked Resolved.",
            user_id=row.user_id,
        )
    else:
        row.status = "reopened"
        _log_history(db, row.id, old_status, "reopened", "citizen", actor_name, body.feedback or "Citizen reported: No, problem not solved.")
        _notify(
            db,
            row,
            target_role="officer",
            title=f"Complaint Reopened: {row.ticket_id}",
            message=f"Citizen reported '{row.title}' is NOT solved. Feedback: {body.feedback or 'No comment'}",
        )
        _notify(
            db,
            row,
            target_role="citizen",
            title=f"Reopened: {row.ticket_id}",
            message=f"Your complaint '{row.title}' has been reopened and sent back to the officer.",
            user_id=row.user_id,
        )

    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    v = db.query(Village).filter(Village.id == row.village_id).first() if row.village_id else None
    serialized = serialize_complaint(row, db, v.name if v else None)
    ws_manager.broadcast_sync("complaint_updated", serialized)
    return serialized


class EscalateRequest(BaseModel):
    reason: str = Field(default="Exceeded SLA response deadline", max_length=500)
    escalate_to: str = Field(default="Mandal Supervisor", max_length=120)


@router.post("/{complaint_id}/escalate")
def escalate_complaint(
    complaint_id: int,
    body: EscalateRequest,
    db: Session = Depends(get_db),
    _officer=Depends(require_officer),
):
    """Flag and escalate an unresolved complaint to a supervisor (never auto-resolves)."""
    row = db.query(WaterComplaint).filter(WaterComplaint.id == complaint_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Complaint not found")
    action = _get_or_create_action(db, row.id)
    now = datetime.now(timezone.utc)
    action.escalated_to = body.escalate_to.strip()
    action.supervisor_notified_at = now
    stamp = now.strftime("%Y-%m-%d %H:%M UTC")
    note = f"[ESCALATED {stamp} -> {action.escalated_to}] {body.reason.strip()}"
    row.officer_notes = f"{row.officer_notes}\n{note}".strip() if row.officer_notes else note
    if row.priority in {"low", "medium"}:
        row.priority = "high"
    row.updated_at = now

    _log_history(db, row.id, row.status, row.status, "officer", _officer.full_name if _officer else "Officer", note)
    _notify(
        db,
        row,
        target_role="supervisor",
        title=f"Escalated: {row.ticket_id}",
        message=f"'{row.title}' escalated to {action.escalated_to}. Reason: {body.reason.strip()}",
    )
    _notify(
        db,
        row,
        target_role="officer",
        title=f"Escalation Logged: {row.ticket_id}",
        message=f"Supervisor ({action.escalated_to}) notified for '{row.title}'.",
    )
    db.commit()
    db.refresh(row)
    v = db.query(Village).filter(Village.id == row.village_id).first() if row.village_id else None
    serialized = serialize_complaint(row, db, v.name if v else None)
    ws_manager.broadcast_sync("complaint_escalated", serialized)
    return serialized
