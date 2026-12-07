"""FR-01 registration, email verification, sign in (with admin MFA), password recovery."""
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select

from ..config import settings
from ..models import Consent, Membership, Profile, User, utcnow
from ..security import (TRUSTED_COOKIE, Ctx, consume_token, get_ctx, hash_password, issue_jwt, issue_trusted_device,
                        make_token, new_totp_secret, recent_token, signed_in, totp_ok, trusted_device_ok,
                        two_factor_required, verify_password)
from ..services import audit, send_email

router = APIRouter(prefix="/auth", tags=["auth"])

_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(request: Request, limit: int = 10, window: int = 60):
    """Per-IP limit on auth endpoints. Replace with Redis-backed limiting when running several API instances."""
    key = f"{request.client.host if request.client else 'x'}:{request.url.path}"
    q, now = _hits[key], time.time()
    while q and q[0] < now - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many attempts. Try again in a minute.")
    q.append(now)


AFFILIATIONS = {"Alumni", "Student", "Faculty", "Founder", "Investor", "Industry"}
ROLE_OPTIONS = {"mentor", "founder", "hiring", "investor", "researcher"}


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=10, max_length=200)
    affiliation: str
    batch: str | None = Field(default=None, max_length=60)
    roles: list[str] = []
    interests: list[str] = Field(default=[], max_length=20)
    source: str | None = Field(default=None, max_length=60)
    accept_terms: bool
    show_in_directory: bool = True
    ai_consent: bool = False
    weekly_digest: bool = True
    referral: str | None = Field(default=None, max_length=16)


GENERIC = {"message": "Check your inbox. If this email can be registered, we have sent a link to continue."}


@router.post("/register", status_code=202, dependencies=[Depends(rate_limit)])
def register(body: RegisterIn, ctx: Ctx = Depends(get_ctx)):
    db = ctx.db
    if not body.accept_terms:
        raise HTTPException(422, "You must accept the terms to join")
    if body.affiliation not in AFFILIATIONS:
        raise HTTPException(422, "Unknown affiliation")
    email = body.email.lower()
    existing = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing:
        # Same answer as a new sign-up so accounts cannot be discovered; tell the owner instead.
        send_email(db, email, "Someone tried to register with your email",
                   "If this was you, sign in or reset your password. Otherwise you can ignore this email.")
        db.commit()
        return GENERIC
    user = User(email=email, name=body.name.strip(), password_hash=hash_password(body.password))
    if body.referral:
        user.referred_by = db.scalar(select(User.id).where(User.referral_code == body.referral.strip().upper()))
    db.add(user)
    db.flush()
    db.add(Profile(user_id=user.id, interests=body.interests, visibility="members" if body.show_in_directory else "hidden",
                   ai_consent=body.ai_consent, open_to_mentoring="mentor" in body.roles,
                   digest_opt_in=body.weekly_digest))
    db.add(Membership(user_id=user.id, institution_id=ctx.tenant.id, affiliation=body.affiliation,
                      roles=[r for r in body.roles if r in ROLE_OPTIONS], batch=body.batch, source=body.source))
    for kind, granted in (("terms", True), ("directory", body.show_in_directory), ("ai", body.ai_consent)):
        db.add(Consent(user_id=user.id, kind=kind, granted=granted))
    send_verification(db, user)
    audit(db, ctx, user.id, "membership.requested", "user", user.id, source=body.source)
    db.commit()
    return GENERIC


def send_verification(db, user: User) -> bool:
    """Queue a fresh verification link. Returns False when one went out in the last few minutes."""
    if recent_token(db, user, "verify", hours=48):
        return False
    raw = make_token(db, user, "verify", hours=48)
    send_email(db, user.email, "Verify your QlickStarter email",
               f"Confirm your email: {settings.public_base_url}/verify/?token={raw}\n\nThe link works for 48 hours.")
    return True


@router.post("/resend-verification", status_code=202)
def resend_verification(ctx: Ctx = Depends(signed_in)):
    if ctx.user.email_verified_at:
        return {"sent": False, "detail": "Your email is already verified"}
    if not send_verification(ctx.db, ctx.user):
        raise HTTPException(429, "We sent a link a few minutes ago. Check your inbox and spam folder, then try again later.")
    audit(ctx.db, ctx, ctx.user.id, "email.verification_resent", "user", ctx.user.id)
    ctx.db.commit()
    return {"sent": True}


class TokenIn(BaseModel):
    token: str


@router.post("/verify-email")
def verify_email(body: TokenIn, ctx: Ctx = Depends(get_ctx)):
    user = consume_token(ctx.db, body.token, "verify")
    if not user:
        raise HTTPException(400, "This link is invalid or has expired")
    user.email_verified_at = utcnow()
    audit(ctx.db, ctx, user.id, "email.verified", "user", user.id)
    ctx.db.commit()
    return {"message": "Email verified. An administrator will confirm your membership."}


class LoginIn(BaseModel):
    email: EmailStr
    password: str
    totp: str | None = None
    remember_device: bool = False


def _set_trusted_cookie(response: Response, value: str | None):
    path = (settings.api_prefix or "") + "/auth"
    if value is None:
        response.delete_cookie(TRUSTED_COOKIE, path=path)
        return
    response.set_cookie(TRUSTED_COOKIE, value, max_age=settings.trusted_device_days * 86400, path=path,
                        httponly=True, secure=settings.env == "production", samesite="strict")


@router.post("/login", dependencies=[Depends(rate_limit)])
def login(body: LoginIn, response: Response, ctx: Ctx = Depends(get_ctx),
          trusted: str | None = Cookie(default=None, alias=TRUSTED_COOKIE)):
    user = ctx.db.scalar(select(User).where(func.lower(User.email) == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Email or password is incorrect")
    trusted_device = False
    if body.totp:
        if not (user.totp_secret and totp_ok(user.totp_secret, body.totp)):
            raise HTTPException(401, "Authenticator code is incorrect")
        mfa = True
        if body.remember_device:
            _set_trusted_cookie(response, issue_trusted_device(user))
            audit(ctx.db, ctx, user.id, "mfa.device_trusted", "user", user.id)
            ctx.db.commit()
            trusted_device = True
    else:
        mfa = trusted_device = trusted_device_ok(user, trusted)
    return {"access_token": issue_jwt(user, mfa=mfa), "token_type": "bearer", "mfa": mfa,
            "trusted_device": trusted_device, "admin_2fa_required": two_factor_required()}


@router.post("/forget-device")
def forget_device(response: Response):
    """Stop trusting this browser: the next administrator sign-in asks for the code again."""
    _set_trusted_cookie(response, None)
    return {"forgotten": True}


class EmailIn(BaseModel):
    email: EmailStr


@router.post("/forgot-password", status_code=202, dependencies=[Depends(rate_limit)])
def forgot(body: EmailIn, ctx: Ctx = Depends(get_ctx)):
    user = ctx.db.scalar(select(User).where(func.lower(User.email) == body.email.lower()))
    if user:
        raw = make_token(ctx.db, user, "reset", hours=2)
        send_email(ctx.db, user.email, "Reset your QlickStarter password",
                   f"Choose a new password: {settings.public_base_url}/reset/?token={raw}")
        ctx.db.commit()
    return {"message": "If the email is registered, a reset link is on its way."}


class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=10, max_length=200)


@router.post("/reset-password", dependencies=[Depends(rate_limit)])
def reset(body: ResetIn, ctx: Ctx = Depends(get_ctx)):
    user = consume_token(ctx.db, body.token, "reset")
    if not user:
        raise HTTPException(400, "This link is invalid or has expired")
    user.password_hash = hash_password(body.password)
    audit(ctx.db, ctx, user.id, "password.reset", "user", user.id)
    ctx.db.commit()
    return {"message": "Password updated. Sign in with your new password."}


@router.post("/mfa/setup")
def mfa_setup(ctx: Ctx = Depends(signed_in)):
    """Administrators enrol an authenticator app. Returns the secret once, as an otpauth URI."""
    if not ctx.is_admin:
        raise HTTPException(403, "Only administrators use authenticator sign-in")
    if ctx.user.totp_secret and not ctx.mfa:
        raise HTTPException(403, "Sign in with your current authenticator code to replace it")
    ctx.user.totp_secret = new_totp_secret()
    audit(ctx.db, ctx, ctx.user.id, "mfa.enrolled", "user", ctx.user.id)
    ctx.db.commit()
    uri = f"otpauth://totp/QlickStarter:{ctx.user.email}?secret={ctx.user.totp_secret}&issuer=QlickStarter"
    return {"secret": ctx.user.totp_secret, "otpauth_uri": uri}
