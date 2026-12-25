"""CLI helper to create/update authorised AquaSentry portal accounts with PBKDF2-SHA256 hashes."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.api.portal.auth import hash_password
from app.database.session import SessionLocal, init_db
from app.models.entities import PortalUser


def upsert_user(full_name: str, email: str, password: str, role: str, language: str = "en") -> str:
    init_db()
    db = SessionLocal()
    try:
        clean_email = email.strip().lower()
        existing = db.query(PortalUser).filter(PortalUser.email == clean_email).first()
        if existing:
            existing.full_name = full_name.strip()
            existing.password_hash = hash_password(password)
            existing.role = role
            existing.is_active = True
            db.commit()
            return f"Updated {role} account: {clean_email}"
        user = PortalUser(
            full_name=full_name.strip(),
            email=clean_email,
            password_hash=hash_password(password),
            role=role,
            language=language,
            is_active=True,
        )
        db.add(user)
        db.commit()
        return f"Created {role} account: {clean_email}"
    finally:
        db.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--name", required=True)
    p.add_argument("--email", required=True)
    p.add_argument("--password", required=True)
    p.add_argument("--role", choices=["citizen", "officer", "admin"], required=True)
    p.add_argument("--lang", choices=["en", "te"], default="en")
    args = p.parse_args()
    print(upsert_user(args.name, args.email, args.password, args.role, args.lang))
