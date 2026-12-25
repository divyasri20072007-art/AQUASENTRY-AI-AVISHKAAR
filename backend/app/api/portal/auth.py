"""Authentication and role-based access control (PBKDF2-SHA256 + HMAC-SHA256 tokens + DB revocation)."""

import base64
import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.entities import PortalUser, RevokedToken

router = APIRouter(prefix="/api/auth", tags=["Auth & Users"])

_SECRET = os.getenv("AQUASENTRY_AUTH_SECRET", "aquasentry-dev-phase1-secret-change-in-prod").encode("utf-8")
# Strictly enforce RBAC by default so unauthorised users can never access officer endpoints
ENFORCE_RBAC = os.getenv("AQUASENTRY_ENFORCE_RBAC", "true").lower() == "true"
OFFICER_INVITE_CODE = os.getenv("AQUASENTRY_OFFICER_INVITE_CODE", "")
SESSION_HOURS = int(os.getenv("AQUASENTRY_SESSION_HOURS", "24"))
OFFICER_ROLES = {"officer", "admin"}


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, expected = stored.split("$", 1)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
        return hmac.compare_digest(dk.hex(), expected)
    except Exception:
        return False


def create_token(user_id: int, role: str) -> tuple[str, str]:
    exp_dt = datetime.now(timezone.utc) + timedelta(hours=SESSION_HOURS)
    payload = {
        "sub": user_id,
        "role": role,
        "jti": secrets.token_hex(16),
        "exp": int(exp_dt.timestamp()),
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii")
    sig = hmac.new(_SECRET, raw.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}", exp_dt.isoformat()


def decode_token(token: str, db: Optional[Session] = None) -> dict:
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(_SECRET, raw.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("bad sig")
        payload = json.loads(base64.urlsafe_b64decode(raw.encode("ascii")).decode("utf-8"))
        if payload.get("exp", 0) < int(datetime.now(timezone.utc).timestamp()):
            raise ValueError("expired")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please log in again.",
        )

    jti = payload.get("jti")
    if db is not None and jti:
        revoked = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
        if revoked:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been signed out. Please log in again.",
            )
    return payload


def _extract_bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return authorization.split(" ", 1)[1].strip()


def require_authenticated(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> PortalUser:
    token = _extract_bearer(authorization)
    payload = decode_token(token, db)
    user = (
        db.query(PortalUser)
        .filter(PortalUser.id == payload.get("sub"), PortalUser.is_active.is_(True))
        .first()
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Active account not found. Please log in again.",
        )
    return user


def require_officer(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Optional[PortalUser]:
    """Always verify active officer/admin account from DB (never trust frontend role)."""
    if not ENFORCE_RBAC:
        return None
    token = _extract_bearer(authorization)
    payload = decode_token(token, db)
    user = (
        db.query(PortalUser)
        .filter(PortalUser.id == payload.get("sub"), PortalUser.is_active.is_(True))
        .first()
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Active officer account not found. Please log in again.",
        )
    if user.role not in OFFICER_ROLES or payload.get("role") not in OFFICER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Authorised Officer role required.",
        )
    return user


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=180)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="citizen")
    invite_code: Optional[str] = None
    village_id: Optional[int] = None
    phone: Optional[str] = None
    language: str = Field(default="en")


class LoginRequest(BaseModel):
    email: str
    password: str
    expected_role: Optional[str] = None  # "citizen" or "officer"


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    village_id: Optional[int] = None
    phone: Optional[str] = None
    language: Optional[str] = None
    notifications_enabled: Optional[bool] = None


def serialize_user(u: PortalUser) -> dict:
    return {
        "id": u.id,
        "full_name": u.full_name,
        "email": u.email,
        "role": u.role,
        "village_id": u.village_id,
        "phone": u.phone,
        "language": u.language,
        "notifications_enabled": u.notifications_enabled,
        "is_active": u.is_active,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


@router.post("/register", status_code=201)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email address required")
    if body.role not in {"citizen", "officer"}:
        raise HTTPException(status_code=400, detail="Role must be 'citizen' or 'officer'")
    # NEVER allow self-registering as an officer without an explicit server invite code
    if body.role == "officer":
        if not OFFICER_INVITE_CODE or not body.invite_code or not hmac.compare_digest(
            body.invite_code.strip(), OFFICER_INVITE_CODE
        ):
            raise HTTPException(
                status_code=403,
                detail="Officer accounts cannot be self-registered without an authorised invite code.",
            )
    if db.query(PortalUser).filter(PortalUser.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    user = PortalUser(
        full_name=body.full_name.strip(),
        email=email,
        password_hash=hash_password(body.password),
        role=body.role,
        village_id=body.village_id,
        phone=body.phone.strip() if body.phone else None,
        language=body.language if body.language in {"en", "te"} else "en",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token, expires_at = create_token(user.id, user.role)
    return {"token": token, "expires_at": expires_at, "user": serialize_user(user)}


@router.post("/login")
def login(body: LoginRequest, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    user = db.query(PortalUser).filter(PortalUser.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled. Contact administrator.")

    expected = (body.expected_role or "").strip().lower()
    if expected == "officer" and user.role not in OFFICER_ROLES:
        raise HTTPException(
            status_code=403,
            detail="This account is registered as a Citizen and is not authorised for the Officer Portal.",
        )
    if expected == "citizen" and user.role in OFFICER_ROLES:
        raise HTTPException(
            status_code=403,
            detail="This is an Officer account. Please sign in through Officer Login.",
        )

    token, expires_at = create_token(user.id, user.role)
    return {"token": token, "expires_at": expires_at, "user": serialize_user(user)}


@router.post("/logout")
def logout(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        try:
            payload = decode_token(token, db=None)
            jti = payload.get("jti")
            if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
                db.add(RevokedToken(jti=jti))
                db.commit()
        except HTTPException:
            pass
    return {"status": "signed_out"}


@router.get("/me")
def get_me(user: PortalUser = Depends(require_authenticated)):
    return serialize_user(user)


@router.patch("/me")
def update_me(
    body: ProfileUpdateRequest,
    user: PortalUser = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    if body.full_name is not None and body.full_name.strip():
        user.full_name = body.full_name.strip()
    if body.village_id is not None:
        user.village_id = body.village_id
    if body.phone is not None:
        user.phone = body.phone.strip()
    if body.language in {"en", "te"}:
        user.language = body.language
    if body.notifications_enabled is not None:
        user.notifications_enabled = body.notifications_enabled
    db.commit()
    db.refresh(user)
    return serialize_user(user)


def bootstrap_officer_from_env(db: Session) -> Optional[str]:
    """Create/sync an authorised officer account on startup when env vars are set (for Render Free Tier with no shell)."""
    email = os.getenv("AQUASENTRY_BOOTSTRAP_OFFICER_EMAIL", "").strip().lower()
    password = os.getenv("AQUASENTRY_BOOTSTRAP_OFFICER_PASSWORD", "")
    full_name = os.getenv("AQUASENTRY_BOOTSTRAP_OFFICER_NAME", "AquaSentry Officer").strip() or "AquaSentry Officer"
    if not email or not password or "@" not in email or len(password) < 6:
        return None
    existing = db.query(PortalUser).filter(PortalUser.email == email).first()
    if existing:
        existing.role = "officer"
        existing.password_hash = hash_password(password)
        existing.is_active = True
        db.commit()
        return f"updated:{email}"
    db.add(
        PortalUser(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role="officer",
            language="en",
            is_active=True,
        )
    )
    db.commit()
    return f"created:{email}"
