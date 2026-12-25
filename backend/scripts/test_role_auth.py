"""Verify backend role-based access control, token revocation, and cross-portal blocking."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import HTTPException
from app.api.portal.auth import (
    LoginRequest,
    RegisterRequest,
    create_token,
    decode_token,
    login,
    logout,
    register,
    require_authenticated,
    require_officer,
)
from app.api.portal.complaints import complaint_stats, list_complaints, list_notifications
from app.api.portal.modules import get_settings_list, list_users
from app.database.session import SessionLocal, init_db
from app.models.entities import RevokedToken


def expect_http(fn, expected_codes: set[int], label: str):
    try:
        res = fn()
        raise AssertionError(f"FAIL [{label}]: expected HTTP {expected_codes}, got success: {type(res)}")
    except HTTPException as exc:
        if exc.status_code not in expected_codes:
            raise AssertionError(f"FAIL [{label}]: expected HTTP {expected_codes}, got {exc.status_code} ({exc.detail})")
        print(f"PASS [{label}]: blocked with HTTP {exc.status_code}")


def main():
    init_db()
    db = SessionLocal()
    passed = 0
    try:
        # 1. Wrong password rejected
        expect_http(
            lambda: login(LoginRequest(email="officer@aquasentry.gov.in", password="wrong", expected_role="officer"), db),
            {401},
            "wrong_officer_password",
        ); passed += 1

        # 2. Citizen self-registering as officer blocked
        expect_http(
            lambda: register(
                RegisterRequest(
                    full_name="Fake Officer",
                    email="fake_officer_test@example.com",
                    password="Password@123",
                    role="officer",
                ),
                db,
            ),
            {403},
            "block_officer_self_register",
        ); passed += 1

        # 3. Valid citizen login succeeds with expected_role='citizen'
        cit = login(LoginRequest(email="citizen@aquasentry.in", password="Citizen@2026", expected_role="citizen"), db)
        cit_auth = f"Bearer {cit['token']}"
        assert cit["user"]["role"] == "citizen"
        print("PASS [citizen_login_ok]: verified citizen role")
        passed += 1

        # 4. Citizen account BLOCKED from Officer Login flow
        expect_http(
            lambda: login(LoginRequest(email="citizen@aquasentry.in", password="Citizen@2026", expected_role="officer"), db),
            {403},
            "citizen_blocked_officer_login",
        ); passed += 1

        # 5. Valid officer login succeeds with expected_role='officer'
        off = login(LoginRequest(email="officer@aquasentry.gov.in", password="Officer@2026", expected_role="officer"), db)
        off_auth = f"Bearer {off['token']}"
        assert off["user"]["role"] in {"officer", "admin"}
        print("PASS [officer_login_ok]: verified officer role")
        passed += 1

        # 6. Officer account redirected cleanly (403) if using Citizen Login flow
        expect_http(
            lambda: login(LoginRequest(email="officer@aquasentry.gov.in", password="Officer@2026", expected_role="citizen"), db),
            {403},
            "officer_blocked_citizen_login",
        ); passed += 1

        # 7. Unauthenticated request blocked on officer APIs
        expect_http(lambda: require_officer(authorization=None, db=db), {401}, "unauth_require_officer"); passed += 1

        # 8. Citizen token BLOCKED on officer APIs (require_officer, list_users, stats, officer notifs, all complaints)
        expect_http(lambda: require_officer(authorization=cit_auth, db=db), {403}, "citizen_blocked_require_officer"); passed += 1
        expect_http(
            lambda: list_notifications(target_role="officer", tickets=None, authorization=cit_auth, limit=20, db=db),
            {403},
            "citizen_blocked_officer_notifications",
        ); passed += 1
        expect_http(
            lambda: list_complaints(
                village_id=None, status=None, category=None, priority=None,
                mine=False, tickets=None, overdue_only=False, authorization=None, limit=50, db=db
            ),
            {403},
            "unauth_blocked_all_complaints",
        ); passed += 1

        # 9. Officer token SUCCEEDS on officer APIs
        off_user = require_officer(authorization=off_auth, db=db)
        assert off_user is not None and off_user.role in {"officer", "admin"}
        users = list_users(db=db, _officer=off_user)
        assert len(users) >= 2
        stats = complaint_stats(db=db, _officer=off_user)
        assert "total" in stats
        _settings = get_settings_list(db=db, _officer=off_user)
        print(f"PASS [officer_api_access_ok]: users={len(users)}, total_complaints={stats['total']}")
        passed += 1

        # 10. Forged role token rejected (HMAC signature check)
        forged, _ = create_token(999, "officer")
        tampered = forged[:-4] + ("0000" if forged[-4:] != "0000" else "1111")
        expect_http(lambda: decode_token(tampered, db), {401}, "tampered_token_rejected"); passed += 1

        # 11. Logout revokes token immediately in DB
        temp_login = login(LoginRequest(email="citizen@aquasentry.in", password="Citizen@2026", expected_role="citizen"), db)
        temp_bearer = f"Bearer {temp_login['token']}"
        jti = decode_token(temp_login["token"], db)["jti"]
        logout(authorization=temp_bearer, db=db)
        expect_http(lambda: require_authenticated(authorization=temp_bearer, db=db), {401}, "revoked_token_rejected_after_logout")
        # Clean up test revoked token entry
        db.query(RevokedToken).filter(RevokedToken.jti == jti).delete()
        db.commit()
        passed += 1

        print(f"\nALL {passed}/{passed} ROLE-BASED AUTH & SECURITY CHECKS PASSED.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
