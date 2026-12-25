"""End-to-end verification of the Complaint Management workflow (cleans up all test rows)."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from fastapi import HTTPException  # noqa: E402
from app.api.portal.complaints import (  # noqa: E402
    CitizenConfirmRequest,
    ComplaintUpdateRequest,
    EscalateRequest,
    confirm_resolution,
    create_complaint,
    escalate_complaint,
    list_complaints,
    list_notifications,
    submit_officer_action,
    update_complaint,
)
from app.database.session import SessionLocal, init_db  # noqa: E402
from app.models.entities import (  # noqa: E402
    ComplaintActionDetail,
    ComplaintStatusHistory,
    InAppNotification,
    WaterComplaint,
)


def _run_coro_sync(coro):
    """Run simple async handlers that have no IO awaits (avoids Windows sandbox socketpair hang)."""
    try:
        coro.send(None)
    except StopIteration as stop:
        return stop.value
    raise RuntimeError("Unexpected await in sync test runner")


def run() -> None:
    init_db()
    db = SessionLocal()
    created_ids: list[int] = []
    try:
        # 1. Citizen submits complaint -> Received
        c1 = _run_coro_sync(create_complaint(
            reporter_name="Test Citizen A",
            category="pipe_leak",
            title="Test pipeline leak on main road",
            description="Automated workflow verification complaint — cleaned up after test.",
            village_id=1,
            reporter_phone=None,
            latitude=18.297,
            longitude=83.894,
            priority="medium",
            photo=None,
            authorization=None,
            db=db,
        ))
        created_ids.append(c1["id"])
        assert c1["status"] == "received", c1["status"]
        assert c1["ticket_id"].startswith("AQ-"), c1["ticket_id"]
        print("[PASS] 1. Submit ->", c1["ticket_id"], c1["status_label"])

        # 2. Officer cannot directly resolve
        try:
            update_complaint(c1["id"], ComplaintUpdateRequest(status="resolved"), db=db, _officer=None)
            raise AssertionError("Officer should NOT be able to resolve directly!")
        except HTTPException as exc:
            assert exc.status_code == 400
            print("[PASS] 2. Direct officer resolve BLOCKED (HTTP 400)")

        # 3. Assign -> assigned
        c2 = update_complaint(c1["id"], ComplaintUpdateRequest(assigned_to="RWS Officer Rao"), db=db, _officer=None)
        assert c2["status"] == "assigned"
        print("[PASS] 3. Assign ->", c2["status_label"])

        # 4. In Progress
        c3 = update_complaint(c1["id"], ComplaintUpdateRequest(status="in_progress", officer_notes="Team dispatched"), db=db, _officer=None)
        assert c3["status"] == "in_progress"
        print("[PASS] 4. Progress ->", c3["status_label"])

        # 5. Officer submits action taken -> Awaiting Citizen Confirmation (NOT resolved)
        c4 = _run_coro_sync(submit_officer_action(c1["id"], action_taken="Replaced leaking joint valve.", assigned_to="RWS Officer Rao", resolution_photo=None, db=db, _officer=None))
        assert c4["status"] == "awaiting_confirmation"
        print("[PASS] 5. Action taken ->", c4["status_label"])

        # 6. Citizen says NO -> Reopened
        c5 = confirm_resolution(c1["id"], CitizenConfirmRequest(solved=False, feedback="Still dripping at night"), authorization=None, db=db)
        assert c5["status"] == "reopened"
        print("[PASS] 6. Citizen NO ->", c5["status_label"])

        # 7. Officer submits second action -> Awaiting Citizen Confirmation
        c6 = _run_coro_sync(submit_officer_action(c1["id"], action_taken="Replaced full pipe section and pressure tested.", assigned_to="RWS Officer Rao", resolution_photo=None, db=db, _officer=None))
        assert c6["status"] == "awaiting_confirmation"
        print("[PASS] 7. Re-action ->", c6["status_label"])

        # 8. Escalation logs supervisor notification & never auto-resolves
        c7 = escalate_complaint(c1["id"], EscalateRequest(reason="Test overdue escalation", escalate_to="Mandal Supervisor"), db=db, _officer=None)
        assert c7["status"] == "awaiting_confirmation" and c7["escalated_to"] == "Mandal Supervisor"
        print("[PASS] 8. Escalation logged without auto-resolving")

        # 9. Citizen says YES -> Resolved
        c8 = confirm_resolution(c1["id"], CitizenConfirmRequest(solved=True, feedback="Leak stopped completely"), authorization=None, db=db)
        assert c8["status"] == "resolved"
        assert len(c8["history"]) >= 7
        print("[PASS] 9. Citizen YES ->", c8["status_label"], f"({len(c8['history'])} history entries)")

        # 10. Privacy check: citizen filter only returns matching ticket
        mine_empty = list_complaints(
            village_id=None, status=None, category=None, priority=None,
            mine=True, tickets="AQ-NONEXISTENT-999", overdue_only=False,
            authorization=None, limit=100, db=db,
        )
        assert len(mine_empty) == 0
        mine_hit = list_complaints(
            village_id=None, status=None, category=None, priority=None,
            mine=True, tickets=c1["ticket_id"], overdue_only=False,
            authorization=None, limit=100, db=db,
        )
        assert len(mine_hit) == 1
        print("[PASS] 10. Own-complaint privacy enforced")

        # 11. Notifications check
        off_notifs = list_notifications(target_role="officer", tickets=None, authorization=None, limit=50, db=db)
        cit_notifs = list_notifications(target_role="citizen", tickets=c1["ticket_id"], authorization=None, limit=50, db=db)
        assert off_notifs["unread_count"] > 0 and cit_notifs["unread_count"] > 0
        print(f"[PASS] 11. Notifications created (officer={off_notifs['unread_count']}, citizen={cit_notifs['unread_count']})")

        print("ALL 11 COMPLAINT WORKFLOW CHECKS PASSED!")
    finally:
        # Clean up ALL test records so zero fake complaints remain in DB
        for cid in created_ids:
            db.query(InAppNotification).filter_by(complaint_id=cid).delete()
            db.query(ComplaintStatusHistory).filter_by(complaint_id=cid).delete()
            db.query(ComplaintActionDetail).filter_by(complaint_id=cid).delete()
            db.query(WaterComplaint).filter_by(id=cid).delete()
        db.commit()
        db.close()
        print("Cleaned up test complaint records (0 fake records left in DB).")


if __name__ == "__main__":
    run()
