"""Rewards and Play: server-side Q Points, games scored on the server, redemption, gifting and admin controls."""
import re
from datetime import timedelta

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Event, GamePlay, utcnow
from conftest import admin_headers, make_admin, verified_member

H = {"X-Tenant": "iift"}


def wallet(client, h):
    return client.get("/me/wallet", headers=h).json()


def give(client, ah, uid, n):
    assert client.post("/admin/points", json={"user_id": uid, "delta": n, "note": "Offline meetup host"},
                       headers=ah).status_code == 200


def test_points_come_only_from_verified_actions_and_pay_once(client):
    ah = admin_headers(client, make_admin())
    a = verified_member(client, "Asha Rao", "asha@example.com", approve=False)
    mid = next(m["id"] for m in client.get("/admin/memberships", headers=ah).json() if m["email"] == "asha@example.com")
    client.post(f"/admin/memberships/{mid}/decide", json={"decision": "approved"}, headers=ah)
    assert wallet(client, a)["balance"] == 100  # alumni verification (Amendment 1 default)
    profile = {"headline": "Trade analyst", "organisation": "Example Co", "geography": "Dubai", "industry": "Logistics",
               "bio": "Ten years in shipping.", "skills": ["Customs", "Freight"]}
    client.patch("/me/profile", json=profile, headers=a)
    client.patch("/me/profile", json=profile, headers=a)
    assert wallet(client, a)["balance"] == 150  # profile completion paid once
    o = client.post("/opportunities", headers=a, json={"type": "idea", "title": "Port slot exchange",
                    "description": "A marketplace for unused port slots across Gulf terminals.", "needs": ["Tech lead"]}).json()
    client.post(f"/opportunities/{o['id']}/submit", headers=a)
    assert wallet(client, a)["balance"] == 150  # submitting alone earns nothing
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah)
    w = wallet(client, a)
    assert w["balance"] == 250 and w["entries"][0]["reason"] == "idea_published"
    # there is no client route that writes points
    assert client.post("/me/wallet", json={"delta": 1000}, headers=a).status_code == 405


def test_world_tour_is_scored_on_the_server_once_a_day(client):
    a = verified_member(client, "Asha Rao", "asha@example.com")
    pending = verified_member(client, "Pending", "p@example.com", approve=False)
    assert client.post("/play/world-tour/start", headers=pending).status_code == 403
    s = client.post("/play/world-tour/start", headers=a).json()
    assert len(s["questions"]) == 5 and all("answer" not in q for q in s["questions"])
    assert client.post("/play/world-tour/start", headers=a).json()["questions"] == s["questions"]  # same tour
    db = SessionLocal()
    truth = {q["id"]: q["answer"] for q in db.scalar(select(GamePlay)).state["questions"]}
    db.close()
    answers = {str(i): truth[i] for i in list(truth)[:3]}
    answers.update({str(i): "Atlantis" for i in list(truth)[3:]})
    r = client.post("/play/world-tour/finish", json={"answers": answers}, headers=a).json()
    assert r["score"] == 3 and r["points"] == 30 and r["balance"] == 30
    assert client.post("/play/world-tour/finish", json={"answers": answers}, headers=a).status_code == 409
    assert client.post("/play/world-tour/start", headers=a).json()["finished"] is True
    assert wallet(client, a)["balance"] == 30


def test_artisan_wheel_pays_one_spin_a_day(client):
    a = verified_member(client, "Asha Rao", "asha@example.com")
    first = client.post("/play/artisan-wheel/spin", headers=a).json()
    again = client.post("/play/artisan-wheel/spin", headers=a).json()
    assert first["points"] == 15 and again["points"] == 0 and again["index"] == first["index"]
    assert len(client.get("/play/artisan-wheel").json()) == 16
    assert client.get("/play/today", headers=a).json()["artisan_wheel"]["played"] is True


def test_redeem_gift_stock_and_refund(client):
    ah = admin_headers(client, make_admin())
    a = verified_member(client, "Asha Rao", "asha@example.com")
    b = verified_member(client, "Kabir Sethi", "kabir@example.com", roles=[])
    outsider = verified_member(client, "Other Hub", "o@example.com", tenant="other")
    aid = client.get("/me", headers=a).json()["user"]["id"]
    bid = client.get("/me", headers=b).json()["user"]["id"]
    oid = client.get("/me", headers=outsider).json()["user"]["id"]
    cat = {r["slug"]: r for r in client.get("/rewards", headers=H).json()}
    seat, tote = cat["start-workshop"], cat["kutch-tote"]
    assert tote["status"] == "pending-partner"
    assert client.post(f"/rewards/{seat['id']}/redeem", json={}, headers=a).status_code == 409  # not enough points
    give(client, ah, aid, 1000)
    assert client.post(f"/rewards/{tote['id']}/redeem", json={}, headers=a).status_code == 409  # partner pending
    r = client.post(f"/rewards/{seat['id']}/redeem", json={}, headers=a).json()
    assert re.fullmatch(r"EVERYONE-2027-[A-Z2-9]{6}", r["code"]) and r["balance"] == 850
    assert client.post(f"/rewards/{seat['id']}/redeem", json={"gift_to": bid}, headers=a).status_code == 422
    client.patch(f"/admin/rewards/{tote['id']}", json={"status": "live", "stock": 1, "partner": "Kutch makers' collective"},
                 headers=ah)
    assert client.post(f"/rewards/{tote['id']}/redeem", json={"gift_to": oid}, headers=a).status_code == 404
    g = client.post(f"/rewards/{tote['id']}/redeem", json={"gift_to": bid, "message": "Thanks for the intro!"}, headers=a)
    assert g.status_code == 201 and g.json()["gift_to"] == "Kabir Sethi"
    assert wallet(client, b)["redemptions"][0]["gift_from"] == "Asha Rao"
    assert client.post(f"/rewards/{tote['id']}/redeem", json={}, headers=a).status_code == 409  # out of stock
    red = client.get("/admin/redemptions", headers=ah).json()
    gift = next(x for x in red if x["reward"] == tote["title"])
    client.post(f"/admin/redemptions/{gift['id']}/status", json={"status": "cancelled"}, headers=ah)
    assert wallet(client, a)["balance"] == 850
    assert client.post(f"/admin/redemptions/{gift['id']}/status", json={"status": "cancelled"},
                       headers=ah).status_code == 409  # no double refund
    assert client.get("/rewards", headers=H).json()  # catalogue public
    assert any(x["action"] == "points.adjusted" for x in client.get("/admin/audit", headers=ah).json())


def test_event_attendance_and_mentor_calls_earn(client):
    ah = admin_headers(client, make_admin())
    a = verified_member(client, "Asha Rao", "asha@example.com")
    b = verified_member(client, "Kabir Sethi", "kabir@example.com", roles=[])
    bid = client.get("/me", headers=b).json()["user"]["id"]
    aid = client.get("/me", headers=a).json()["user"]["id"]
    e = client.post("/admin/events", headers=ah, json={"title": "Q Bootcamp: Start", "kind": "bootcamp",
                                                         "starts_at": "2027-01-16T10:00:00Z"}).json()
    client.post(f"/events/{e['id']}/register", headers=a)
    assert client.post(f"/admin/events/{e['id']}/attendance", json={"user_ids": [aid]}, headers=ah).status_code == 409
    db = SessionLocal()
    db.get(Event, e["id"]).starts_at = utcnow() - timedelta(hours=1)
    db.commit()
    db.close()
    r = client.post(f"/admin/events/{e['id']}/attendance", json={"user_ids": [aid, bid]}, headers=ah).json()
    assert r == {"marked": 1, "certificates": 0, "ignored": 1}  # Kabir never registered
    client.post(f"/admin/events/{e['id']}/attendance", json={"user_ids": [aid]}, headers=ah)
    assert wallet(client, a)["balance"] == 40
    # mentor call: points only when the mentee confirms
    client.patch("/me/profile", json={"open_to_mentoring": True, "mentor_topics": ["Fundraising"]}, headers=a)
    req = client.post(f"/mentors/{aid}/requests", headers=b, json={"topic": "Fundraising",
                      "message": "Could we talk about raising a seed round for an export startup?"}).json()
    client.post(f"/mentor-requests/{req['id']}/respond", json={"action": "accept"}, headers=a)
    client.post(f"/mentor-requests/{req['id']}/complete", json={}, headers=a)
    assert wallet(client, a)["balance"] == 40
    client.post(f"/mentor-requests/{req['id']}/complete", json={"rating": 5}, headers=b)
    assert wallet(client, a)["balance"] == 140 and wallet(client, b)["balance"] == 20
    lb = client.get("/play/leaderboard", headers=b).json()
    assert [x["name"] for x in lb] == ["Asha Rao", "Kabir Sethi"]
