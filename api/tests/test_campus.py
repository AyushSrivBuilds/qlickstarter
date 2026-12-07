"""AI Campus on Q Bootcamp: catalogue, notify-me, batches, waiting list, paid gating, attendance, certificates and the
learning-to-project loop."""
from datetime import timedelta

from app.db import SessionLocal
from app.models import Event, utcnow
from conftest import admin_headers, make_admin, verified_member

H = {"X-Tenant": "iift"}


def _past(eid):
    db = SessionLocal()
    db.get(Event, eid).starts_at = utcnow() - timedelta(hours=1)
    db.commit()
    db.close()


def test_catalogue_is_honest_until_an_admin_schedules_a_batch(client):
    rows = client.get("/programs", headers=H).json()
    assert len(rows) == 13
    agent = next(p for p in rows if p["slug"] == "build-your-first-ai-agent")
    # no invented dates, prices or trainers
    assert agent["state"]["label"] == "Register Your Interest" and agent["fee"] == "Fee to be announced"
    assert agent["next_session"] is None
    d = client.get("/programs/build-your-first-ai-agent", headers=H).json()
    assert d["trainers"] == [] and d["sessions"] == [] and len(d["agenda"]) == 7 and d["resources"] == []
    assert {p["slug"] for p in client.get("/programs?featured=true", headers=H).json()} == {
        "ai-literacy-for-everyone", "ai-for-cxos", "build-your-first-ai-agent"}
    assert [p["slug"] for p in client.get("/programs?pillar=entrepreneurship", headers=H).json()] == [
        "build-an-ai-powered-business", "ai-innovation-hackathon"]
    assert client.get("/programs?q=agent", headers=H).json()
    assert client.get("/programs/nope", headers=H).status_code == 404


def test_notify_me_then_batch_opens_and_waiting_list_is_emailed_once(client):
    body = {"name": "Meera", "email": "meera@example.com", "consent": True}
    assert client.post("/programs/build-your-first-ai-agent/notify", json={**body, "consent": False}, headers=H).status_code == 422
    assert client.post("/programs/build-your-first-ai-agent/notify", json=body, headers=H).status_code == 202
    assert client.post("/programs/build-your-first-ai-agent/notify", json=body, headers=H).status_code == 202  # idempotent
    assert client.post("/notify/jobs", json=body, headers=H).status_code == 202
    assert client.post("/notify/unknown", json=body, headers=H).status_code == 404
    ah = admin_headers(client, make_admin())
    progs = client.get("/admin/programs", headers=ah).json()
    agent = next(p for p in progs if p["slug"] == "build-your-first-ai-agent")
    assert agent["interested"] == 1
    e = client.post("/admin/events", headers=ah, json={"title": "Build Your First AI Agent: January batch",
                    "starts_at": "2027-01-20T04:30:00Z", "program_id": agent["id"], "capacity": 1,
                    "meeting_url": "https://meet.example.com/agent"}).json()
    assert e["notified"] == 1
    e2 = client.post("/admin/events", headers=ah, json={"title": "Second batch", "starts_at": "2027-02-20T04:30:00Z",
                     "program_id": agent["id"]}).json()
    assert e2["notified"] == 0  # told once only
    d = client.get("/programs/build-your-first-ai-agent", headers=H).json()
    assert d["state"]["label"] == "Registration Open" and len(d["sessions"]) == 2
    assert "meeting_url" not in d["sessions"][0]  # private link hidden from the public


def test_capacity_waiting_list_promotion_and_duplicate_prevention(client):
    ah = admin_headers(client, make_admin())
    pid = next(p["id"] for p in client.get("/admin/programs", headers=ah).json() if p["slug"] == "ai-literacy-for-everyone")
    client.patch(f"/admin/programs/{pid}", json={"fee_type": "free"}, headers=ah)
    e = client.post("/admin/events", headers=ah, json={"title": "AI Literacy: batch 1", "starts_at": "2027-01-10T04:30:00Z",
                    "program_id": pid, "capacity": 1, "meeting_url": "https://meet.example.com/lit"}).json()
    a = verified_member(client, "Asha Rao", "asha@example.com")
    b = verified_member(client, "Kabir Sethi", "kabir@example.com")
    r = client.post(f"/events/{e['id']}/register", headers=a).json()
    assert r["my_registration"] == "confirmed" and r["meeting_url"].startswith("https://")
    assert client.post(f"/events/{e['id']}/register", headers=a).json()["registered"] == 1  # no duplicates
    rb = client.post(f"/events/{e['id']}/register", headers=b).json()
    assert rb["my_registration"] == "waitlisted" and "meeting_url" not in rb
    d = client.get("/programs/ai-literacy-for-everyone", headers=H).json()
    assert d["state"]["label"] == "Sold Out" and d["fee"] == "Free"
    client.delete(f"/events/{e['id']}/register", headers=a)
    learning = client.get("/me/learning", headers=b).json()
    assert learning["registrations"][0]["status"] == "confirmed"  # promoted from the waiting list
    # ordinary events keep the old behaviour: full means full
    ev = client.post("/admin/events", headers=ah, json={"title": "Meetup", "starts_at": "2027-01-10T10:00:00Z", "capacity": 1}).json()
    client.post(f"/events/{ev['id']}/register", headers=a)
    assert client.post(f"/events/{ev['id']}/register", headers=b).status_code == 409


def test_paid_programmes_cannot_be_bought_until_checkout_exists(client):
    ah = admin_headers(client, make_admin())
    pid = next(p["id"] for p in client.get("/admin/programs", headers=ah).json() if p["slug"] == "ai-for-cxos")
    assert client.patch(f"/admin/programs/{pid}", json={"fee_type": "paid"}, headers=ah).status_code == 422  # needs a price
    client.patch(f"/admin/programs/{pid}", json={"fee_type": "paid", "price_inr": 2999}, headers=ah)
    e = client.post("/admin/events", headers=ah, json={"title": "AI for CXOs", "starts_at": "2027-01-10T04:30:00Z",
                    "program_id": pid}).json()
    a = verified_member(client, "Asha Rao", "asha@example.com")
    r = client.post(f"/events/{e['id']}/register", headers=a)
    assert r.status_code == 409 and "opens soon" in r.json()["detail"]
    d = client.get("/programs/ai-for-cxos", headers=H).json()
    assert d["fee"] == "₹2,999" and d["state"]["key"] == "interest" and d["paid_checkout"] is False


def test_attendance_pays_by_programme_issues_certificates_and_invites_a_showcase(client):
    ah = admin_headers(client, make_admin())
    pid = next(p["id"] for p in client.get("/admin/programs", headers=ah).json() if p["slug"] == "build-your-first-ai-agent")
    client.patch(f"/admin/programs/{pid}", json={"fee_type": "free", "resources": [{"title": "Workbook", "url": "https://example.com/wb"}]}, headers=ah)
    assert client.patch(f"/admin/programs/{pid}", json={"resources": [{"title": "Bad", "url": "http://x"}]}, headers=ah).status_code == 422
    e = client.post("/admin/events", headers=ah, json={"title": "Agent batch", "starts_at": "2027-01-10T04:30:00Z",
                    "program_id": pid}).json()
    a = verified_member(client, "Asha Rao", "asha@example.com")
    aid = client.get("/me", headers=a).json()["user"]["id"]
    assert client.get("/programs/build-your-first-ai-agent", headers=a).json()["resources"] == []
    client.post(f"/events/{e['id']}/register", headers=a)
    assert client.get("/programs/build-your-first-ai-agent", headers=a).json()["resources"][0]["title"] == "Workbook"
    _past(e["id"])
    r = client.post(f"/admin/events/{e['id']}/attendance", json={"user_ids": [aid]}, headers=ah).json()
    assert r["marked"] == 1 and r["certificates"] == 1
    again = client.post(f"/admin/events/{e['id']}/attendance", json={"user_ids": [aid]}, headers=ah).json()
    assert again["marked"] == 0 and again["certificates"] == 0
    w = client.get("/me/wallet", headers=a).json()
    assert w["balance"] == 100 and w["entries"][0]["reason"] == "agent_bootcamp_completed"
    cert = client.get("/me/learning", headers=a).json()["certificates"][0]
    assert cert["showcased"] is False and cert["code"].startswith("QS-")
    v = client.get(f"/certificates/{cert['code'].lower()}", headers=H).json()
    assert v["name"] == "Asha Rao" and "not an accredited" in v["note"]
    assert client.get("/certificates/QS-NOPE", headers=H).status_code == 404
    # learning-to-project loop
    o = client.post("/opportunities", headers=a, json={"type": "project", "title": "Freight quote agent",
                    "description": "An agent that drafts freight quotes from emails, with human approval.",
                    "program_id": pid, "tags": ["AI agent"], "needs": ["Pilot customer"]}).json()
    assert o["program_id"] == pid
    client.post(f"/opportunities/{o['id']}/submit", headers=a)
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah)
    assert client.get("/me/learning", headers=a).json()["certificates"][0]["showcased"] is True
    d = client.get("/programs/build-your-first-ai-agent", headers=a).json()
    assert d["showcase"][0]["title"] == "Freight quote agent"
    ach = {x["key"]: x["earned"] for x in client.get("/me/achievements", headers=a).json()["items"]}
    assert ach["certified"] and ach["showcased-learning"] and ach["builder"]


def test_corporate_enquiry_goes_to_admins_only(client):
    body = {"company": "Example Logistics", "name": "Ravi", "email": "ravi@example.com", "role": "L&D head",
            "team_size": "50-200", "goals": "Agent building for operations", "format": "On-site", "consent": True}
    assert client.post("/corporate-enquiries", json={**body, "consent": False}, headers=H).status_code == 422
    assert client.post("/corporate-enquiries", json=body, headers=H).status_code == 202
    a = verified_member(client, "Asha Rao", "asha@example.com")
    assert client.get("/admin/corporate-enquiries", headers=a).status_code == 403
    ah = admin_headers(client, make_admin())
    rows = client.get("/admin/corporate-enquiries", headers=ah).json()
    assert rows[0]["company"] == "Example Logistics"
    assert client.post(f"/admin/corporate-enquiries/{rows[0]['id']}/status", json={"status": "contacted"}, headers=ah).json()["status"] == "contacted"


def test_trainers_appear_only_when_published(client):
    ah = admin_headers(client, make_admin())
    t = client.post("/admin/trainers", headers=ah, json={"name": "Trainer One", "headline": "Agent builder"}).json()
    assert client.get("/trainers", headers=H).json() == []
    client.patch(f"/admin/trainers/{t['id']}", headers=ah, json={"name": "Trainer One", "published": True})
    assert client.get("/trainers", headers=H).json()[0]["name"] == "Trainer One"


def test_search_groups_results_and_includes_programmes(client):
    r = client.get("/search?q=agent", headers=H).json()
    assert "program" in r["groups"] and any(x["slug"] == "build-your-first-ai-agent" for x in r["groups"]["program"])
