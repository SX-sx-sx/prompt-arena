"""Local auth API (no Supabase): signup, login, me, forgot-password, reset-password, forgot-email."""

import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import asyncpg
from asyncpg.exceptions import InsufficientPrivilegeError, UndefinedTableError
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, EmailStr

from app.auth import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db import get_pool

router = APIRouter(prefix="/api/auth", tags=["auth"])


class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    username: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


class ForgotEmailRequest(BaseModel):
    username: str


class AuthUser(BaseModel):
    id: str
    email: str
    username: str
    avatar_url: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    user: AuthUser


def _get_token_from_header(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    return authorization[7:].strip()


def _db_unavailable_503(detail: str) -> HTTPException:
    return HTTPException(status_code=503, detail=detail)


@router.post("/signup", response_model=AuthResponse)
async def signup(body: SignupRequest) -> AuthResponse:
    """Create a new user (local auth). Requires DATABASE_URL and local_auth table."""
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    pwd_bytes = body.password.encode("utf-8")
    if len(pwd_bytes) > 72:
        raise HTTPException(status_code=400, detail="Password must be at most 72 bytes (bcrypt limit).")
    username = body.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required.")

    pool = await get_pool()
    if not pool:
        raise HTTPException(
            status_code=503,
            detail="Database not configured. Run ./scripts/serve.sh setup and set DATABASE_URL.",
        )

    user_id = str(uuid.uuid4())
    try:
        password_hash = hash_password(body.password)
    except ValueError:
        raise HTTPException(status_code=400, detail="Password must be at most 72 bytes (bcrypt limit).") from None

    async with pool.acquire() as conn:
        try:
            await conn.execute(
                """
                INSERT INTO public.users (id, username, level, total_xp, title, created_at, updated_at)
                VALUES ($1, $2, 1, 0, 'AI Novice', NOW(), NOW())
                """,
                user_id,
                username,
            )
        except asyncpg.UniqueViolationError:
            raise HTTPException(status_code=400, detail="Username already taken.") from None
        except InsufficientPrivilegeError:
            raise _db_unavailable_503(
                "Database permission denied. Ensure the DB user has access to public.users (e.g. run ./scripts/serve.sh clear-db).",
            ) from None

        try:
            await conn.execute(
                """
                INSERT INTO public.local_auth (user_id, email, password_hash)
                VALUES ($1, $2, $3)
                """,
                user_id,
                body.email.lower(),
                password_hash,
            )
        except asyncpg.UniqueViolationError:
            await conn.execute("DELETE FROM public.users WHERE id = $1", user_id)
            raise HTTPException(status_code=400, detail="Email already registered.") from None
        except UndefinedTableError:
            raise _db_unavailable_503(
                "Local auth table missing. Run: ./scripts/serve.sh clear-db (then restart the backend).",
            ) from None
        except InsufficientPrivilegeError:
            raise _db_unavailable_503(
                "Database permission denied. Ensure the DB user has access to public.local_auth (e.g. run ./scripts/serve.sh clear-db).",
            ) from None

    token = create_access_token(subject=user_id)
    return AuthResponse(
        access_token=token,
        user=AuthUser(id=user_id, email=body.email, username=username, avatar_url=None),
    )


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest) -> AuthResponse:
    """Sign in with email and password (local auth)."""
    pool = await get_pool()
    if not pool:
        raise HTTPException(
            status_code=503,
            detail="Database not configured.",
        )

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT la.user_id, la.password_hash, u.username, u.avatar_url
            FROM public.local_auth la
            JOIN public.users u ON u.id = la.user_id
            WHERE la.email = $1
            """,
            body.email.lower(),
        )

    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    user_id = str(row["user_id"])
    token = create_access_token(subject=user_id)
    return AuthResponse(
        access_token=token,
        user=AuthUser(
            id=user_id,
            email=body.email,
            username=row["username"],
            avatar_url=row["avatar_url"],
        ),
    )


@router.get("/me", response_model=AuthUser)
async def me(authorization: Optional[str] = Header(None, alias="Authorization")) -> AuthUser:
    """Return current user from JWT (local auth)."""
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated.")

    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")

    pool = await get_pool()
    if not pool:
        raise HTTPException(status_code=503, detail="Database not configured.")

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT u.id, u.username, u.avatar_url, la.email
            FROM public.users u
            JOIN public.local_auth la ON la.user_id = u.id
            WHERE u.id = $1
            """,
            uuid.UUID(user_id),
        )

    if not row:
        raise HTTPException(status_code=401, detail="User not found.")

    return AuthUser(
        id=str(row["id"]),
        email=row["email"],
        username=row["username"],
        avatar_url=row["avatar_url"],
    )


RESET_TOKEN_EXPIRE_HOURS = 1


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest) -> dict:
    """Start password reset by email. Returns a reset link (no email sent by default)."""
    pool = await get_pool()
    if not pool:
        raise HTTPException(status_code=503, detail="Database not configured.")

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT user_id FROM public.local_auth WHERE email = $1",
            body.email.lower(),
        )
    if not row:
        return {"message": "If an account exists with that email, a reset link has been sent."}

    user_id = row["user_id"]
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=RESET_TOKEN_EXPIRE_HOURS)
    try:
        async with pool.acquire() as conn:
            await conn.execute(
                """
                INSERT INTO public.password_reset_tokens (token, user_id, expires_at)
                VALUES ($1, $2, $3)
                """,
                token,
                user_id,
                expires_at,
            )
    except UndefinedTableError:
        raise _db_unavailable_503(
            "Password reset not available. Run: ./scripts/serve.sh clear-db (then restart the backend).",
        ) from None
    except InsufficientPrivilegeError:
        raise _db_unavailable_503(
            "Database permission denied. Run: ./scripts/serve.sh clear-db.",
        ) from None

    return {
        "message": "If an account exists with that email, use the link below to reset your password.",
        "reset_link": f"/reset-password?token={token}",
    }


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest) -> dict:
    """Reset password using the token from forgot-password."""
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    pwd_bytes = body.new_password.encode("utf-8")
    if len(pwd_bytes) > 72:
        raise HTTPException(status_code=400, detail="Password must be at most 72 bytes (bcrypt limit).")

    pool = await get_pool()
    if not pool:
        raise HTTPException(status_code=503, detail="Database not configured.")

    token = (body.token or "").strip()
    if not token:
        raise HTTPException(status_code=400, detail="Reset token is required.")

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT user_id FROM public.password_reset_tokens
            WHERE token = $1 AND expires_at > NOW()
            """,
            token,
        )
    if not row:
        raise HTTPException(status_code=400, detail="Invalid or expired reset link. Request a new one.")

    user_id = row["user_id"]
    try:
        password_hash = hash_password(body.new_password)
    except ValueError:
        raise HTTPException(status_code=400, detail="Password must be at most 72 bytes (bcrypt limit).") from None

    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE public.local_auth SET password_hash = $1 WHERE user_id = $2",
            password_hash,
            user_id,
        )
        await conn.execute("DELETE FROM public.password_reset_tokens WHERE token = $1", token)

    return {"message": "Password has been reset. You can sign in with your new password."}


@router.post("/forgot-email")
async def forgot_email(body: ForgotEmailRequest) -> dict:
    """Look up account email by username."""
    username = (body.username or "").strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required.")

    pool = await get_pool()
    if not pool:
        raise HTTPException(status_code=503, detail="Database not configured.")

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT la.email
            FROM public.users u
            JOIN public.local_auth la ON la.user_id = u.id
            WHERE u.username = $1
            """,
            username,
        )
    if not row:
        raise HTTPException(status_code=404, detail="No account found with that username.")

    return {"email": row["email"]}
