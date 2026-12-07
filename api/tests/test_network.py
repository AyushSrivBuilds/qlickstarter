"""Partner hubs, mentor calls, per-field privacy and the weekly digest."""
import re

from sqlalchemy import select

from app.db import SessionLocal
from app.models import OutboundEmail, User
from conftest import admin_headers, make_admin, verified_member

H = {"X-Tenant": "iift"}


def test_hubs_listing_creation_and_joining(client):
    assert {h["slug"] for h in client.get("/hubs").json()} == {"iift", "other"}
    s = make_admin()
    ah = admin_headers(client, s)
    body = {"slug": "example-school", "name": "Example School Alumni", "short_name": "Example", "status": "coming-soon"}
    assert client.post("/admin/hubs", json=body, headers=ah).status_code == 403  # hub admins can't add hubs
    db = SessionLocal()
    db.scalar(select(User).where(User.email == "admin@example.com")).is_platform_admin = True
    db.commit()
    db.close()
    assert client.post("/admin/hubs", json=body, headers=ah).status_code == 201
    assert client.post("/admin/hubs", json=body, headers=ah).status_code == 409
    a = verified_member(client, "Asha Rao", "asha@example.com")
    assert client.post("/hubs/example-school/join", json={"affiliation": "Alumni"}, headers=a).status_code == 404
    client.post("/admin/hubs/example-school/status", json={"status": "live"}, headers=ah)
    r = client.post("/hubs/example-school/join", json={"affiliation": "Alumni", "batch": "2014"}, headers=a)
    assert r.status_code == 202 and r.json()["status"] == "pending"
    mine = {h["slug"]: h["status"] for h in client.get("/me/hubs", headers=a).json()}
    assert mine == {"iift": "approved", "example-school": "pending"}
    d = client.get("/hubs/iift").json()
    assert d["members"] >= 1 and "upcoming_events" in d


def test_mentor_request_accept_shares_contact_and_respects_slots(client):
    mentor = verified_member(client, "Meera Iyer", "meera@example.com")
    client.patch("/me/profile", json={"open_to_mentoring": True, "mentor_topics": ["Fundraising", "Export markets"],
                                      "mentor_monthly_slots": 1}, headers=mentor)
    a = verified_member(client, "Kabir Sethi", "kabir@example.com", roles=[])
    b = verified_member(client, "Farah Khan", "farah@example.com", roles=[])
    pending = verified_member(client, "Pending Person", "p@example.com", approve=False, roles=[])
    found = client.get("/mentors?topic=fundraising", headers=a).json()
    assert [m["name"] for m in found["items"]] == ["Meera Iyer"] and "Export markets" in found["topics"]
    mid = found["items"][0]["id"]
    assert client.get("/mentors", headers=pending).status_code == 403
    ask = {"topic": "Fundraising", "message": "Could we talk about raising a seed round for an export startup?"}
    assert client.post(f"/mentors/{mid}/requests", json={**ask, "topic": "Cooking"}, headers=a).status_code == 422
    r = client.post(f"/mentors/{mid}/requests", json=ask, headers=a)
    assert r.status_code == 201
    assert client.post(f"/mentors/{mid}/requests", json=ask, headers=a).status_code == 409  # one open request
    rb = client.post(f"/mentors/{mid}/requests", json=ask, headers=b).json()
    mine = client.get("/me/mentoring", headers=a).json()[0]
    assert mine["contact_email"] is None and mine["status"] == "pending"
    assert client.post(f"/mentor-requests/{r.json()['id']}/respond", json={"action": "accept"}, headers=a).status_code == 403
    acc = client.post(f"/mentor-requests/{r.json()['id']}/respond",
                      json={"action": "accept", "meeting_link": "https://meet.example.com/x"}, headers=mentor)
    assert acc.status_code == 200
    mine = client.get("/me/mentoring", headers=a).json()[0]
    assert mine["contact_email"] == "meera@example.com" and mine["meeting_link"].startswith("https://")
    # one slot a month: the second request can't be accepted until the mentor raises slots
    assert client.post(f"/mentor-requests/{rb['id']}/respond", json={"action": "accept"}, headers=mentor).status_code == 409
    assert client.get("/mentors", headers=b).json()["items"][0]["slots_left"] == 0
    done = client.post(f"/mentor-requests/{r.json()['id']}/complete", json={"rating": 5}, headers=a).json()
    assert done["status"] == "completed" and done["rating"] == 5


def test_per_field_privacy_in_directory_and_profile(client):
    a = verified_member(client, "Asha Rao", "asha@example.com", roles=[])
    b = verified_member(client, "Ben Thomas", "ben@example.com", roles=[])
    client.patch("/me/profile", json={"organisation": "Secret Corp", "geography": "Dubai", "website": "https://ben.example.com",
                                      "field_visibility": {"organisation": "private", "website": "connections"}}, headers=b)
    assert client.patch("/me/profile", json={"field_visibility": {"email": "members"}}, headers=b).status_code == 422
    assert client.patch("/me/profile", json={"field_visibility": {"salary": "members"}}, headers=b).status_code == 422
    ben = [p for p in client.get("/members", headers=a).json()["items"] if p["name"] == "Ben Thomas"][0]
    assert "organisation" not in ben and "website" not in ben and "email" not in ben and ben["geography"] == "Dubai"
    # a private field can't be probed through search
    assert client.get("/members?q=secret", headers=a).json()["total"] == 0
    # once connected (accepted mentor call), connection-level fields appear
    client.patch("/me/profile", json={"open_to_mentoring": True, "mentor_topics": ["Logistics"]}, headers=b)
    bid = ben["id"]
    r = client.post(f"/mentors/{bid}/requests", json={"topic": "Logistics", "message": "Keen to learn about port logistics."}, headers=a).json()
    client.post(f"/mentor-requests/{r['id']}/respond", json={"action": "accept"}, headers=b)
    view = client.get(f"/members/{bid}", headers=a).json()
    assert view["connected"] and view["website"] == "https://ben.example.com" and "organisation" not in view
    assert "email" not in view  # email defaults to private
    own = client.get("/me", headers=b).json()["user"]
    assert own["organisation"] == "Secret Corp" and own["field_visibility"]["organisation"] == "private"


def test_weekly_digest_job_is_matched_idempotent_and_unsubscribable(client, monkeypatch):
    from app import config
    object.__setattr__(config.settings, "job_token", "job-secret")
    s = make_admin()
    ah = admin_headers(client, s)
    owner = verified_member(client, "Kabir Sethi", "kabir@example.com", roles=[])
    reader = verified_member(client, "Farah Khan", "farah@example.com", interests=["AI"], roles=[])
    verified_member(client, "No Digest", "nod@example.com", weekly_digest=False, roles=[])
    o = client.post("/opportunities", headers=owner, json={
        "type": "startup", "title": "Trade analytics for MSMEs", "description": "AI trade analytics for small exporters.",
        "industry": "Technology", "tags": ["AI", "Trade"], "needs": ["Technology co-founder"]}).json()
    client.post(f"/opportunities/{o['id']}/submit", headers=owner)
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah)
    assert "Trade analytics" in client.get("/me/digest-preview", headers=reader).json()["body"]
    assert client.post("/jobs/weekly-digest", headers={"X-Job-Token": "wrong"}).status_code == 403
    first = client.post("/jobs/weekly-digest", headers={"X-Job-Token": "job-secret"}).json()
    assert first["sent"] >= 1
    again = client.post("/jobs/weekly-digest", headers={"X-Job-Token": "job-secret"}).json()
    assert again["sent"] == 0  # one digest per user per week
    db = SessionLocal()
    to = {m.to for m in db.scalars(select(OutboundEmail).where(OutboundEmail.subject.like("Your QlickStarter week%")))}
    db.close()
    assert "farah@example.com" in to and "nod@example.com" not in to  # opted out
    db = SessionLocal()
    body = db.scalars(select(OutboundEmail).where(OutboundEmail.to == "farah@example.com",
                                                  OutboundEmail.subject.like("Your QlickStarter week%"))).first().body
    db.close()
    tok = re.search(r"unsubscribe/\?token=([\w.\-]+)", body).group(1)
    assert client.post("/digest/unsubscribe", json={"token": tok}).status_code == 200
    assert client.get("/me", headers=reader).json()["user"]["digest_opt_in"] is False
    assert client.post("/digest/unsubscribe", json={"token": "nope"}).status_code == 400
