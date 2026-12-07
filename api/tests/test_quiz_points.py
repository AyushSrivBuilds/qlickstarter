"""Q Quiz and configurable Q Points: categories, limits, explanations, challenges, rules, reversals, referrals and
collaboration milestones."""
from datetime import timedelta

from sqlalchemy import select

from app.db import SessionLocal
from app.models import GamePlay, Membership, User, utcnow
from app.quiz_data import BANK, CATEGORIES
from conftest import admin_headers, join, last_link, make_admin, verified_member

H = {"X-Tenant": "iift"}


def _answers(uid, game, day=None, right=True):
    db = SessionLocal()
    q = select(GamePlay).where(GamePlay.user_id == uid, GamePlay.game == game)
    p = db.scalar(q)
    db.close()
    return {str(x["id"]): (x["answer"] if right else "wrong") for x in p.state["questions"]}


def test_bank_is_well_formed():
    assert set(BANK) == set(CATEGORIES) and len(CATEGORIES) == 9
    for cat, qs in BANK.items():
        assert len(qs) >= 5, cat
        for q in qs:
            assert len(set(q["options"])) == 4 and q["answer"] in q["options"] and q["explain"], q["q"]


def test_category_quiz_hides_answers_explains_and_pays_within_limits(client):
    a = verified_member(client, "Asha Rao", "asha@example.com")
    uid = client.get("/me", headers=a).json()["user"]["id"]
    ov = client.get("/quiz", headers=a).json()
    assert len(ov["categories"]) == 9 and ov["featured"] in CATEGORIES
    s = client.post("/quiz/agents/start", headers=a).json()
    assert len(s["questions"]) == 5 and all("answer" not in q and "explain" not in q for q in s["questions"])
    assert client.post("/quiz/agents/start", headers=a).json()["questions"] == s["questions"]
    r = client.post("/quiz/agents/finish", json={"answers": _answers(uid, "quiz:agents")}, headers=a).json()
    assert r["score"] == 5 and r["points"] == 10 and all(x["explain"] for x in r["results"])
    assert "/ai-campus/program/" in r["next"]["href"]  # AI quiz leads to an AI Campus workshop
    assert client.post("/quiz/agents/finish", json={"answers": {}}, headers=a).status_code == 409  # one play a day
    assert client.post("/quiz/agents/start", headers=a).json()["finished"] is True
    # zero correct earns nothing
    client.post("/quiz/general/start", headers=a)
    assert client.post("/quiz/general/finish", json={"answers": _answers(uid, "quiz:general", right=False)}, headers=a).json()["points"] == 0
    # daily limit: three paid quizzes a day
    for cat in ("ai", "genai", "trade"):
        client.post(f"/quiz/{cat}/start", headers=a)
        r = client.post(f"/quiz/{cat}/finish", json={"answers": _answers(uid, f"quiz:{cat}")}, headers=a).json()
    assert r["points"] == 0 and r["balance"] == 30
    hist = client.get("/quiz/history", headers=a).json()
    assert len(hist) == 5 and hist[0]["results"]
    assert client.get("/quiz/leaderboard", headers=a).json()[0]["correct"] == 20
    assert client.post("/quiz/nope/start", headers=a).status_code == 404
    assert client.post("/quiz/ai/start", headers={**H}).status_code == 401


def test_challenge_is_fair_timed_and_pays_the_winner_once(client):
    ah = admin_headers(client, make_admin())
    now = utcnow()
    c = client.post("/admin/quiz-challenges", headers=ah, json={"title": "AI Week challenge", "category": "ai",
                    "starts_at": (now - timedelta(minutes=5)).isoformat(), "ends_at": (now + timedelta(hours=1)).isoformat()}).json()
    assert c["phase"] == "live"
    a = verified_member(client, "Asha Rao", "asha@example.com")
    b = verified_member(client, "Kabir Sethi", "kabir@example.com")
    ua, ub = (client.get("/me", headers=h).json()["user"]["id"] for h in (a, b))
    qa = client.post(f"/quiz/challenges/{c['id']}/start", headers=a).json()["questions"]
    qb = client.post(f"/quiz/challenges/{c['id']}/start", headers=b).json()["questions"]
    assert qa == qb  # same questions for everyone
    client.post(f"/quiz/challenges/{c['id']}/finish", json={"answers": _answers(ua, f"challenge:{c['id']}")}, headers=a)
    client.post(f"/quiz/challenges/{c['id']}/finish", json={"answers": _answers(ub, f"challenge:{c['id']}", right=False)}, headers=b)
    board = client.get(f"/quiz/challenges/{c['id']}/leaderboard", headers=b).json()["rows"]
    assert board[0]["name"] == "Asha Rao" and board[0]["score"] == 5
    closed = client.post(f"/admin/quiz-challenges/{c['id']}/close", headers=ah).json()
    assert closed["winner_ids"] == [ua]
    assert client.post(f"/admin/quiz-challenges/{c['id']}/close", headers=ah).status_code == 409
    assert client.get("/me/wallet", headers=a).json()["balance"] == 50
    assert client.post(f"/quiz/challenges/{c['id']}/start", headers=a).json()["finished"] is True


def test_admin_configures_rules_and_reverses_awards_with_audit(client):
    ah = admin_headers(client, make_admin())
    rules = {r["reason"]: r for r in client.get("/admin/reward-rules", headers=ah).json()}
    expected = {"profile_complete": 50, "welcome": 100, "quiz_complete": 10, "quiz_challenge_winner": 50,
                "ai_literacy_attended": 50, "agent_bootcamp_completed": 100, "idea_published": 100,
                "intro_accepted": 50, "collab_milestone": 150, "mentor_call": 100, "referral": 50, "hackathon": 100}
    assert {k: rules[k]["points"] for k in expected} == expected
    a = verified_member(client, "Asha Rao", "asha@example.com")
    uid = client.get("/me", headers=a).json()["user"]["id"]
    client.put("/admin/reward-rules/quiz_complete", json={"points": 25, "daily_limit": 1}, headers=ah)
    client.post("/quiz/ai/start", headers=a)
    assert client.post("/quiz/ai/finish", json={"answers": _answers(uid, "quiz:ai")}, headers=a).json()["points"] == 25
    client.put("/admin/reward-rules/quiz_complete", json={"points": 25, "active": False}, headers=ah)
    client.post("/quiz/genai/start", headers=a)
    assert client.post("/quiz/genai/finish", json={"answers": _answers(uid, "quiz:genai")}, headers=a).json()["points"] == 0
    assert client.put("/admin/reward-rules/unknown", json={"points": 1}, headers=ah).status_code == 404
    assert client.put("/admin/reward-rules/quiz_complete", json={"points": 1}, headers=a).status_code == 403
    entry = client.get(f"/admin/points/ledger?user_id={uid}", headers=ah).json()[0]
    r = client.post(f"/admin/points/{entry['id']}/reverse", json={"note": "Duplicate account"}, headers=ah)
    assert r.json()["balance"] == 0
    assert client.post(f"/admin/points/{entry['id']}/reverse", json={"note": "Again please"}, headers=ah).status_code == 409
    hist = client.get("/me/wallet/history", headers=a).json()
    assert hist["total"] == 2 and hist["items"][0]["reason"] == "reversal"
    actions = {x["action"] for x in client.get("/admin/audit", headers=ah).json()}
    assert {"reward_rule.updated", "points.reversed"} <= actions
    client.delete("/admin/reward-rules/quiz_complete", headers=ah)
    assert {r["reason"]: r for r in client.get("/admin/reward-rules", headers=ah).json()}["quiz_complete"]["points"] == 10


def test_referral_pays_only_when_the_referred_member_is_verified(client):
    ah = admin_headers(client, make_admin())
    a = verified_member(client, "Asha Rao", "asha@example.com")
    code = client.get("/me/referral", headers=a).json()["code"]
    assert client.get("/me/referral", headers=a).json()["code"] == code
    join(client, "Neel Shah", "neel@example.com", referral=code)
    client.post("/auth/verify-email", json={"token": last_link("neel@example.com", "verify")}, headers=H)
    assert client.get("/me/wallet", headers=a).json()["balance"] == 0
    mid = next(m["id"] for m in client.get("/admin/memberships", headers=ah).json() if m["email"] == "neel@example.com")
    client.post(f"/admin/memberships/{mid}/decide", json={"decision": "approved"}, headers=ah)
    assert client.get("/me/wallet", headers=a).json()["balance"] == 50
    assert client.get("/me/referral", headers=a).json()["verified"] == 1


def test_collaboration_accept_and_milestone_pay_the_collaborator_once(client):
    ah = admin_headers(client, make_admin())
    a = verified_member(client, "Asha Rao", "asha@example.com")
    b = verified_member(client, "Kabir Sethi", "kabir@example.com")
    o = client.post("/opportunities", headers=a, json={"type": "startup", "title": "Port slot exchange",
                    "description": "A marketplace for unused port slots.", "needs": ["Tech lead"]}).json()
    client.post(f"/opportunities/{o['id']}/submit", headers=a)
    client.post(f"/admin/opportunities/{o['id']}/decide", json={"decision": "publish"}, headers=ah)
    needs = client.get("/needs", headers=b).json()
    assert needs["items"][0]["need"]["label"] == "Tech lead"
    i = client.post(f"/opportunities/{o['id']}/interests", headers=b, json={"message": "I can lead the tech build.",
                    "need_id": needs["items"][0]["need"]["id"]}).json()
    assert client.post(f"/interests/{i['id']}/milestone", json={"note": "Prototype shipped"}, headers=a).status_code == 409
    client.post(f"/interests/{i['id']}/respond", json={"action": "accept"}, headers=a)
    assert client.post(f"/interests/{i['id']}/milestone", json={"note": "Prototype shipped"}, headers=b).status_code == 404
    r = client.post(f"/interests/{i['id']}/milestone", json={"note": "Prototype shipped"}, headers=a)
    assert r.status_code == 200 and r.json()["milestone_at"]
    assert client.post(f"/interests/{i['id']}/milestone", json={"note": "Prototype shipped"}, headers=a).status_code == 409
    assert client.get("/me/wallet", headers=b).json()["balance"] == 200  # 50 accepted + 150 milestone
