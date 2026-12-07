"""Acceptance criteria from the PRD, end to end through the API."""
from sqlalchemy import select

from app.db import SessionLocal
from app.models import OutboundEmail
from conftest import admin_headers, join, last_link, login, make_admin, verified_member

H = {"X-Tenant": "iift"}


def test_registration_verification_and_pending_restrictions(client):
    join(client, "Asha Rao", "asha@example.com")
    h = login(client, "asha@example.com")
    me = client.get("/me", headers=h).json()
    assert me["membership"]["status"] == "pending" and not me["email_verified"]
    # pending/unverified members cannot reach restricted content
    assert client.get("/members", headers=h).status_code == 403
    assert client.post("/auth/verify-email", json={"token": last_link("asha@example.com", "verify")}, headers=H).status_code == 200
    assert client.get("/members", headers=h).status_code == 403  # still pending approval
    # admin approves
    s = make_admin()
    ah = admin_headers(client, s)
    pend = client.get("/admin/memberships", headers=ah).json()
    mid = next(p["id"] for p in pend if p["email"] == "asha@example.com")
    assert client.post(f"/admin/memberships/{mid}/decide", json={"decision": "approved"}, headers=ah).status_code == 200
    assert client.get("/members", headers=h).status_code == 200
    audit = client.get("/admin/audit", headers=ah).json()
    assert any(a["action"] == "membership.approved" for a in audit)


def test_duplicate_email_is_safe_and_password_recovery(client):
    join(client, "Asha Rao", "asha@example.com")
    r = client.post("/auth/register", json={"name": "Other", "email": "ASHA@example.com", "password": "another password 1",
                                            "affiliation": "Alumni", "accept_terms": True}, headers=H)
    assert r.status_code == 202  # same response, no account enumeration
    db = SessionLocal()
    assert db.scalars(select(OutboundEmail).where(OutboundEmail.to == "asha@example.com")).all()[-1].subject.startswith("Someone tried")
    db.close()
    client.post("/auth/forgot-password", json={"email": "asha@example.com"}, headers=H)
    tok = last_link("asha@example.com", "reset")
    assert client.post("/auth/reset-password", json={"token": tok, "password": "brand new password"}, headers=H).status_code == 200
    assert client.post("/auth/reset-password", json={"token": tok, "password": "brand new password"}, headers=H).status_code == 400
    assert client.post("/auth/login", json={"email": "asha@example.com", "password": "brand new password"}, headers=H).status_code == 200


def test_admin_requires_mfa_and_role(client):
    s = make_admin()
    no_mfa = login(client, "admin@example.com")
    assert client.get("/admin/overview", headers=no_mfa).status_code == 403
    bad = client.post("/auth/login", json={"email": "admin@example.com", "password": "correct horse battery", "totp": "000000"}, headers=H)
    assert bad.status_code == 401
    assert client.get("/admin/overview", headers=admin_headers(client, s)).status_code == 200
    m = verified_member(client, "Member", "m@example.com")
    assert client.get("/admin/overview", headers=m).status_code == 403


def test_submit_moderate_publish_interest_and_respond(client):
    s = make_admin()
    ah = admin_headers(client, s)
    owner = verified_member(client, "Kabir Sethi", "kabir@example.com")
    other = verified_member(client, "Farah Khan", "farah@example.com", interests=["AI"])
    o = client.post("/opportunities", headers=owner, json={
        "type": "startup", "title": "Trade analytics for MSMEs", "description": "AI trade analytics for small exporters.",
        "industry": "Technology", "tags": ["AI", "Trade"], "needs": ["Technology co-founder", "Pilot partners"]}).json()
    assert o["status"] == "draft"
    # drafts are private
    assert client.get(f"/opportunities/{o['id']}", headers=other).status_code == 404
    assert client.post(f"/opportunities/{o['id']}/submit", headers=owner).json()["status"] == "submitted"
    # changes requested needs a reason
    assert client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "changes"}, headers=ah).status_code == 422
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "changes", "reason": "Add a timeline"}, headers=ah)
    client.patch(f"/opportunities/{o['id']}", json={"timeline": "Pilot by March"}, headers=owner)
    client.post(f"/opportunities/{o['id']}/submit", headers=owner)
    pub = client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah).json()
    assert pub["status"] == "published"
    # filters find the published item; visitors do not see members-only records
    assert client.get("/opportunities?need=co-founder", headers=other).json()["total"] == 1
    assert client.get("/opportunities", headers=H).json()["total"] == 0
    # another member expresses interest; duplicates are blocked
    need = pub["needs"][0]["id"]
    i = client.post(f"/opportunities/{o['id']}/interests", json={"need_id": need, "message": "I can help build this."}, headers=other)
    assert i.status_code == 201
    assert client.post(f"/opportunities/{o['id']}/interests", json={"message": "Again, I can help."}, headers=other).status_code == 409
    assert client.post(f"/opportunities/{o['id']}/interests", json={"message": "Own record interest"}, headers=owner).status_code == 409
    iid = i.json()["id"]
    assert "contact" not in i.json()
    # owner asks a question, requester replies, owner accepts; both see status and contacts
    client.post(f"/interests/{iid}/respond", json={"action": "clarify", "message": "When can you start?"}, headers=owner)
    client.post(f"/interests/{iid}/reply", json={"message": "Next month."}, headers=other)
    acc = client.post(f"/interests/{iid}/respond", json={"action": "accept"}, headers=owner).json()
    assert acc["status"] == "accepted" and acc["contact"]["email"] == "farah@example.com"
    sent = client.get("/me/interests", headers=other).json()["sent"][0]
    assert sent["status"] == "accepted" and sent["contact"]["email"] == "kabir@example.com"
    # material edit after publishing goes back to review
    client.patch(f"/opportunities/{o['id']}", json={"title": "Trade analytics for MSME exporters"}, headers=owner)
    assert client.get(f"/opportunities/{o['id']}", headers=owner).json()["status"] == "submitted"


def test_matching_reasons_and_dismissal(client):
    s = make_admin()
    ah = admin_headers(client, s)
    owner = verified_member(client, "Owner", "o@example.com")
    me = verified_member(client, "Me", "me@example.com")
    client.patch("/me/profile", json={"skills": ["Logistics"], "interests": ["Sustainability"]}, headers=me)
    o = client.post("/opportunities", headers=owner, json={"type": "project", "title": "Green ports playbook",
        "description": "Lower emission drayage around ports.", "tags": ["Sustainability", "Logistics"],
        "needs": ["Mentor in logistics"]}).json()
    client.post(f"/opportunities/{o['id']}/submit", headers=owner)
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah)
    m = client.get("/me/matches", headers=me).json()
    assert m[0]["opportunity"]["id"] == o["id"] and set(m[0]["reasons"]) == {"Logistics", "Sustainability"}
    client.post(f"/me/matches/{o['id']}/dismiss", headers=me)
    assert client.get("/me/matches", headers=me).json() == []


def test_directory_respects_privacy_and_tenant(client):
    a = verified_member(client, "Visible Person", "v@example.com")
    verified_member(client, "Hidden Person", "h@example.com", show_in_directory=False)
    verified_member(client, "Other Tenant", "x@example.com", tenant="other")
    names = [p["name"] for p in client.get("/members", headers=a).json()["items"]]
    assert names == ["Visible Person"]
    client.patch("/me/profile", json={"visibility": "hidden"}, headers=a)
    assert client.get("/members", headers=a).json()["total"] == 0
    # search returns only authorised data and says so when empty
    assert client.get("/search?q=hidden", headers=a).json()["note"]


def test_events_register_once_capacity_cancel_and_export(client):
    s = make_admin()
    ah = admin_headers(client, s)
    e = client.post("/admin/events", headers=ah, json={"title": "Bootcamp 1", "starts_at": "2027-01-16T10:00:00Z",
                                                        "capacity": 1, "meeting_url": "https://zoom.example/j/1"}).json()
    a = verified_member(client, "Ann", "a@example.com", approve=False)  # verified email is enough to register
    b = verified_member(client, "Ben", "b@example.com")
    r1 = client.post(f"/events/{e['id']}/register", headers=a).json()
    assert r1["registered"] == 1 and r1["meeting_url"]
    assert client.post(f"/events/{e['id']}/register", headers=a).json()["registered"] == 1  # once
    assert client.post(f"/events/{e['id']}/register", headers=b).status_code == 409  # full
    assert "meeting_url" not in client.get("/events", headers=b).json()[0]
    csv = client.get(f"/admin/events/{e['id']}/registrations.csv", headers=ah).text
    assert csv.count("\n") == 2 and "a@example.com" in csv
    assert client.post(f"/admin/events/{e['id']}/cancel", headers=ah).json()["notified"] == 1
    assert client.get("/events", headers=a).json()[0]["status"] == "cancelled"
    assert any("Cancelled" in n["text"] for n in client.get("/me/notifications", headers=a).json())


def test_campaign_signup_attribution_and_nominations(client):
    s = make_admin()
    ah = admin_headers(client, s)
    c = client.post("/admin/campaigns", headers=ah, json={"slug": "diamond-jubilee", "title": "Diamond Jubilee"}).json()
    assert client.post("/campaigns/diamond-jubilee/signups", json={"name": "Guest", "email": "g@example.com",
                       "source": "convocation-qr", "consent": True}, headers=H).status_code == 404  # draft
    client.post(f"/admin/campaigns/{c['id']}/status", json={"status": "live"}, headers=ah)
    for _ in range(2):
        client.post("/campaigns/diamond-jubilee/signups", json={"name": "=HYPERLINK(1)", "email": "g@example.com",
                    "source": "convocation-qr", "consent": True}, headers=H)
    assert client.get("/campaigns/diamond-jubilee", headers=H).json()["signups"] == 1
    out = client.get(f"/admin/campaigns/{c['id']}/signups.csv", headers=ah).text
    assert "'=HYPERLINK(1)" in out and "convocation-qr" in out
    m = verified_member(client, "Nominator", "n@example.com", approve=False)
    nid = client.post("/nominations", headers=m, json={"kind": "cxo_podcast", "nominee_name": "A Leader",
                      "nominee_org": "Some Co", "reason": "Built a global brand from India over 20 years."}).json()["id"]
    assert client.post(f"/admin/nominations/{nid}/decide", json={"decision": "approved"}, headers=ah).status_code == 409
    client.post(f"/admin/nominations/{nid}/consent", json={"consent": "confirmed"}, headers=ah)
    assert client.post(f"/admin/nominations/{nid}/decide", json={"decision": "approved"}, headers=ah).json()["status"] == "approved"


def test_enrichment_is_suggestion_only(client):
    m = verified_member(client, "Mia", "m@example.com")
    r = client.post("/assist/suggest-tags", json={"text": "AI for export tariff analysis. Second sentence."}, headers=m).json()
    assert "AI" in r["tags"] and "Trade" in r["tags"] and r["summary"].startswith("AI for export")


def test_partner_enquiry_is_public_and_admin_only_to_read(client):
    body = {"org": "Example Business School", "kind": "university", "name": "Meera Iyer",
            "email": "meera@example.org", "message": "We'd like a community for our alumni."}
    assert client.post("/partner-enquiries", json=body, headers=H).status_code == 202
    assert client.post("/partner-enquiries", json={**body, "kind": "spam"}, headers=H).status_code == 422
    assert client.get("/admin/partner-enquiries", headers=H).status_code in (401, 403)
    s = make_admin()
    rows = client.get("/admin/partner-enquiries", headers=admin_headers(client, s)).json()
    assert rows[0]["org"] == "Example Business School"
