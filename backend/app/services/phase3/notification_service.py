"""Modular telecom & notification service stub (honest status, zero paid calls)."""

from __future__ import annotations

import os
from typing import Any


def get_telecom_status() -> dict[str, Any]:
    """Return honest configuration state for SMS and Telugu voice channels."""
    exotel_sid = bool(os.getenv("EXOTEL_SID", "").strip())
    exotel_token = bool(os.getenv("EXOTEL_API_TOKEN", "").strip())
    sms_key = bool(os.getenv("SMS_GATEWAY_API_KEY", "").strip())

    exotel_configured = exotel_sid and exotel_token
    return {
        "exotel_voice": {
            "configured": exotel_configured,
            "status": "CONFIGURED_NOT_TESTED" if exotel_configured else "NOT_CONFIGURED",
            "capability": "Automated Telugu voice calls (IVR alerts & complaint updates)",
            "required_env": ["EXOTEL_SID", "EXOTEL_API_KEY", "EXOTEL_API_TOKEN", "EXOTEL_CALLER_ID"],
        },
        "sms_alerts": {
            "configured": sms_key,
            "status": "CONFIGURED_NOT_TESTED" if sms_key else "NOT_CONFIGURED",
            "capability": "SMS water shortage alerts, complaint ticket & status notifications",
            "required_env": ["SMS_GATEWAY_API_KEY", "SMS_SENDER_ID"],
        },
        "in_app_websocket": {
            "configured": True,
            "status": "ACTIVE",
            "capability": "Real-time dashboard notifications for sync runs & complaint escalation (/ws/sync)",
        },
        "consent_policy": (
            "Citizens must explicitly opt in to SMS or automated voice alerts. "
            "No paid telecommunication provider is activated automatically."
        ),
        "live_delivery_verified": False,
    }


def dispatch_notification_stub(
    channel: str,
    recipient: str | None,
    message: str,
    consent_granted: bool = False,
) -> dict[str, Any]:
    """Safe, honest dispatcher that never claims SMS/voice delivery without verified credentials."""
    if not consent_granted:
        return {"channel": channel, "dispatched": False, "reason": "Citizen consent not granted"}
    if not recipient:
        return {"channel": channel, "dispatched": False, "reason": "Recipient contact missing"}
    status = get_telecom_status()
    if channel == "voice" and not status["exotel_voice"]["configured"]:
        return {"channel": channel, "dispatched": False, "reason": "Exotel credentials not configured"}
    if channel == "sms" and not status["sms_alerts"]["configured"]:
        return {"channel": channel, "dispatched": False, "reason": "SMS gateway credentials not configured"}
    return {
        "channel": channel,
        "dispatched": False,
        "reason": "Provider credentials detected, but live gateway test has not been authorized",
    }
