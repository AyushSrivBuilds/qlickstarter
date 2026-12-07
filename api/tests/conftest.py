import os
import re
import sys
import tempfile

_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_db.name}"
os.environ["API_PREFIX"] = ""
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Institution, Membership, OutboundEmail, Profile, User, utcnow  # noqa: E402
from app.routers.auth import _hits  # noqa: E402
from app.security import hash_password, new_totp_secret, totp_code  # noqa: E402


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    _hits.clear()
    db = SessionLocal()
    for slug in ("iift", "other"):
        db.add(Institution(slug=slug, name=slug.upper()))
    db.commit()
    db.close()
    return TestClient(app)


def last_link(email: str, kind: str) -> str:
    db = SessionLocal()
    m = db.scalars(select(OutboundEmail).where(OutboundEmail.to == email).order_by(OutboundEmail.id.desc())).first()
    db.close()
    return re.search(kind + r"/?\?token=([\w\-]+)", m.body).group(1)


def join(client, name, email, tenant="iift", **kw):
    body = {"name": name, "email": email, "password": "correct horse battery", "affiliation": "Alumni",
            "batch": "MBA (IB) 2014", "roles": ["mentor"], "interests": ["Trade"], "source": "convocation-qr",
            "accept_terms": True, **kw}
    r = client.post("/auth/register", json=body, headers={"X-Tenant": tenant})
    assert r.status_code == 202, r.text
    return r


def login(client, email, totp=None, tenant="iift"):
    r = client.post("/auth/login", json={"email": email, "password": "correct horse battery", "totp": totp},
                    headers={"X-Tenant": tenant})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["access_token"], "X-Tenant": tenant}


def verified_member(client, name, email, approve=True, tenant="iift", **kw):
    join(client, name, email, tenant=tenant, **kw)
    client.post("/auth/verify-email", json={"token": last_link(email, "verify")}, headers={"X-Tenant": tenant})
    if approve:
        db = SessionLocal()
        u = db.scalar(select(User).where(User.email == email))
        m = db.scalar(select(Membership).where(Membership.user_id == u.id))
        m.status = "approved"
        db.commit()
        db.close()
    return login(client, email, tenant=tenant)


def make_admin(email="admin@example.com"):
    db = SessionLocal()
    t = db.scalar(select(Institution).where(Institution.slug == "iift"))
    secret = new_totp_secret()
    u = User(email=email, name="Admin", password_hash=hash_password("correct horse battery"),
             email_verified_at=utcnow(), totp_secret=secret)
    db.add(u)
    db.flush()
    db.add(Profile(user_id=u.id))
    db.add(Membership(user_id=u.id, institution_id=t.id, status="approved", affiliation="Alumni",
                      roles=["institution_admin"]))
    db.commit()
    db.close()
    return secret


def admin_headers(client, secret, email="admin@example.com"):
    return login(client, email, totp=totp_code(secret))
