"""An admin can resend the verification email, or confirm the address and approve, for an unverified applicant."""
from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import OutboundEmail
from conftest import admin_headers, join, login, make_admin

H = {"X-Tenant": "iift"}


def _count(email):
    db = SessionLocal()
    n = db.scalar(select(func.count(OutboundEmail.id)).where(OutboundEmail.to == email))
    db.close()
    return n


def test_admin_resend_and_confirm_email_approval(client):
    join(client, "Saum Test", "saum@example.com")
    ah = admin_headers(client, make_admin())
    row = next(p for p in client.get("/admin/memberships", headers=ah).json() if p["email"] == "saum@example.com")
    assert not row["email_verified"]
    st = client.get("/admin/email-status", headers=ah).json()
    assert st["configured"] is False and st["unsent"] >= 1
    # plain approval is still refused for an unverified address
    assert client.post(f"/admin/memberships/{row['id']}/decide", json={"decision": "approved"}, headers=ah).status_code == 409
    # a link went out at registration, so an immediate resend is throttled
    assert client.post(f"/admin/memberships/{row['id']}/resend-verification", headers=ah).status_code == 429
    # confirming the address needs a reason
    r = client.post(f"/admin/memberships/{row['id']}/decide", json={"decision": "approved", "confirm_email": True}, headers=ah)
    assert r.status_code == 422
    before = _count("saum@example.com")
    r = client.post(f"/admin/memberships/{row['id']}/decide",
                    json={"decision": "approved", "confirm_email": True, "reason": "Confirmed by phone with the applicant"}, headers=ah)
    assert r.status_code == 200
    assert _count("saum@example.com") == before + 1
    me = client.get("/me", headers=login(client, "saum@example.com")).json()
    assert me["email_verified"] and me["membership"]["status"] == "approved"
    audit = client.get("/admin/audit", headers=ah).json()
    assert any(a["action"] == "email.verified_by_admin" for a in audit)


def test_member_resend_verification_is_throttled(client):
    join(client, "Ira Test", "ira@example.com")
    h = login(client, "ira@example.com")
    assert client.post("/auth/resend-verification", headers=h).status_code == 429
