"""Admin two-factor: the ADMIN_2FA_REQUIRED switch and "trust this device"."""
import dataclasses

import pytest
from sqlalchemy import select

from app import security
from app.db import SessionLocal
from app.models import User
from app.security import TRUSTED_COOKIE, hash_password, totp_code
from conftest import login, make_admin

PW = "correct horse battery"


def _post_login(client, totp=None, remember=False):
    return client.post("/auth/login", json={"email": "admin@example.com", "password": PW, "totp": totp,
                                            "remember_device": remember}, headers={"X-Tenant": "iift"})


def _hdr(r):
    return {"Authorization": "Bearer " + r.json()["access_token"], "X-Tenant": "iift"}


@pytest.fixture()
def two_factor_off(monkeypatch):
    monkeypatch.setattr(security, "settings", dataclasses.replace(security.settings, admin_2fa_required=False))


def test_code_required_by_default(client):
    make_admin()
    h = login(client, "admin@example.com")
    assert client.get("/admin/overview", headers=h).status_code == 403
    me = client.get("/me", headers=h).json()
    assert me["admin_2fa_required"] is True and me["mfa"] is False


def test_switch_off_lets_admin_in_with_password(client, two_factor_off):
    make_admin()
    h = login(client, "admin@example.com")
    assert client.get("/admin/overview", headers=h).status_code == 200
    assert client.get("/me", headers=h).json()["admin_2fa_required"] is False


def test_switch_off_still_admins_only(client, two_factor_off):
    from conftest import verified_member
    h = verified_member(client, "Asha", "asha@example.com")
    assert client.get("/admin/overview", headers=h).status_code == 403


def test_wrong_code_still_rejected(client):
    make_admin()
    assert _post_login(client, totp="12345x").status_code == 401


def test_trust_this_device(client):
    s = make_admin()
    r = _post_login(client, totp=totp_code(s), remember=True)
    assert r.status_code == 200 and r.json()["trusted_device"] is True
    cookie = r.cookies.get(TRUSTED_COOKIE)
    assert cookie and "httponly" in r.headers["set-cookie"].lower()
    # Next sign-in on this browser: password only, and administration works.
    r2 = _post_login(client)
    assert r2.json()["mfa"] is True
    assert client.get("/admin/overview", headers=_hdr(r2)).status_code == 200
    # Another browser without the cookie still needs the code.
    client.cookies.clear()
    assert _post_login(client).json()["mfa"] is False
    # The device token cannot be used as a session.
    assert client.get("/me", headers={"Authorization": "Bearer " + cookie, "X-Tenant": "iift"}).status_code == 401


def test_without_remember_no_cookie(client):
    s = make_admin()
    r = _post_login(client, totp=totp_code(s))
    assert r.json()["mfa"] is True and TRUSTED_COOKIE not in r.cookies
    assert _post_login(client).json()["mfa"] is False


def test_forget_device(client):
    s = make_admin()
    _post_login(client, totp=totp_code(s), remember=True)
    assert client.post("/auth/forget-device").status_code == 200
    assert _post_login(client).json()["mfa"] is False


def test_password_change_revokes_trusted_devices(client):
    s = make_admin()
    _post_login(client, totp=totp_code(s), remember=True)
    db = SessionLocal()
    u = db.scalar(select(User).where(User.email == "admin@example.com"))
    u.password_hash = hash_password(PW)  # new hash (new salt) = password changed
    db.commit()
    db.close()
    assert _post_login(client).json()["mfa"] is False


def test_cookie_is_bound_to_its_user(client):
    s = make_admin()
    make_admin("second@example.com")
    _post_login(client, totp=totp_code(s), remember=True)
    r = client.post("/auth/login", json={"email": "second@example.com", "password": PW}, headers={"X-Tenant": "iift"})
    assert r.json()["mfa"] is False
