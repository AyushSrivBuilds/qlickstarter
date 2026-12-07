"""Passwords, tokens, TOTP and the access-control dependencies.

Access is enforced here, on every API call, never only in the web UI (PRD FR-16).
"""
import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .models import Institution, Membership, Token, User, utcnow

pwd = CryptContext(schemes=["argon2"], deprecated="auto")
bearer = HTTPBearer(auto_error=False)


def hash_password(p: str) -> str:
    return pwd.hash(p)


def verify_password(p: str, h: str) -> bool:
    try:
        return pwd.verify(p, h)
    except Exception:
        return False


def issue_jwt(user: User, mfa: bool = False) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user.id), "mfa": mfa, "iat": now, "exp": now + timedelta(minutes=settings.jwt_ttl_minutes)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


# ---- one-time tokens (verify email, reset password) ----

def _h(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def make_token(db: Session, user: User, purpose: str, hours: int) -> str:
    raw = secrets.token_urlsafe(32)
    db.add(Token(user_id=user.id, purpose=purpose, token_hash=_h(raw), expires_at=utcnow() + timedelta(hours=hours)))
    return raw


def recent_token(db: Session, user: User, purpose: str, hours: int, minutes: int = 5) -> bool:
    """True if a token of this purpose was issued in the last few minutes (tokens store only their expiry)."""
    cutoff = utcnow() + timedelta(hours=hours) - timedelta(minutes=minutes)
    return bool(db.scalar(select(Token.id).where(Token.user_id == user.id, Token.purpose == purpose,
                                                 Token.used_at.is_(None), Token.expires_at > cutoff)))


def consume_token(db: Session, raw: str, purpose: str) -> User | None:
    t = db.scalar(select(Token).where(Token.token_hash == _h(raw), Token.purpose == purpose))
    if not t or t.used_at:
        return None
    exp = t.expires_at if t.expires_at.tzinfo else t.expires_at.replace(tzinfo=timezone.utc)
    if exp < utcnow():
        return None
    t.used_at = utcnow()
    return db.get(User, t.user_id)


# ---- TOTP (RFC 6238) for administrator MFA ----

def new_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp_code(secret: str, at: float | None = None, step: int = 30) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    counter = int((at or time.time()) // step)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    o = digest[-1] & 0x0F
    code = (struct.unpack(">I", digest[o:o + 4])[0] & 0x7FFFFFFF) % 1_000_000
    return f"{code:06d}"


def totp_ok(secret: str, code: str) -> bool:
    now = time.time()
    return any(hmac.compare_digest(totp_code(secret, now + d * 30), code or "") for d in (-1, 0, 1))


def two_factor_required() -> bool:
    return settings.admin_2fa_required


# ---- trusted devices: skip the authenticator code on one browser for a while ----
# The cookie is a signed token tied to the user's current authenticator secret and password, so setting up a
# new authenticator or changing the password revokes every trusted device. Rotating JWT_SECRET revokes all.

TRUSTED_COOKIE = "qs_trusted_device"


def _device_fingerprint(user: User) -> str:
    return hashlib.sha256(f"{user.totp_secret or ''}|{user.password_hash}".encode()).hexdigest()[:32]


def issue_trusted_device(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user.id), "purpose": "trusted_device", "fp": _device_fingerprint(user), "iat": now,
               "exp": now + timedelta(days=settings.trusted_device_days)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def trusted_device_ok(user: User, raw: str | None) -> bool:
    if not raw or not user.totp_secret:
        return False
    try:
        p = jwt.decode(raw, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return False
    return (p.get("purpose") == "trusted_device" and p.get("sub") == str(user.id)
            and hmac.compare_digest(str(p.get("fp", "")), _device_fingerprint(user)))


# ---- request context ----

class Ctx:
    def __init__(self, db: Session, tenant: Institution, user: User | None, membership: Membership | None, mfa: bool):
        self.db, self.tenant, self.user, self.membership, self.mfa = db, tenant, user, membership, mfa

    @property
    def approved(self) -> bool:
        return bool(self.membership and self.membership.status == "approved")

    @property
    def is_admin(self) -> bool:
        if not self.user:
            return False
        if self.user.is_platform_admin:
            return True
        return bool(self.approved and "institution_admin" in (self.membership.roles or []))


def get_ctx(
    db: Session = Depends(get_db),
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    x_tenant: str | None = Header(default=None),
) -> Ctx:
    tenant = db.scalar(select(Institution).where(Institution.slug == (x_tenant or settings.default_tenant)))
    if not tenant:
        raise HTTPException(404, "Unknown institution")
    user, mfa = None, False
    if creds:
        try:
            payload = jwt.decode(creds.credentials, settings.jwt_secret, algorithms=["HS256"])
        except jwt.PyJWTError:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session")
        if payload.get("purpose"):  # a trusted-device token is never a session
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid session")
        user = db.get(User, int(payload["sub"]))
        if not user:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid session")
        mfa = bool(payload.get("mfa"))
    membership = None
    if user:
        membership = db.scalar(
            select(Membership).where(Membership.user_id == user.id, Membership.institution_id == tenant.id)
        )
    return Ctx(db, tenant, user, membership, mfa)


def signed_in(ctx: Ctx = Depends(get_ctx)) -> Ctx:
    if not ctx.user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    return ctx


def verified_email(ctx: Ctx = Depends(signed_in)) -> Ctx:
    if not ctx.user.email_verified_at:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Verify your email first")
    return ctx


def member(ctx: Ctx = Depends(verified_email)) -> Ctx:
    if not ctx.approved:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your membership is pending verification")
    return ctx


def admin(ctx: Ctx = Depends(signed_in)) -> Ctx:
    if not ctx.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Administrator access required")
    if not ctx.mfa and two_factor_required():
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sign in with your authenticator code to use administration")
    return ctx
