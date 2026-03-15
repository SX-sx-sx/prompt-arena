"""User and profile API routes.

Production: profile from the database (users + achievements + recent scores).
Returns 404 when user not found or DB not configured.
"""

import os
from typing import Optional

from fastapi import APIRouter, File, HTTPException, Request, UploadFile

from app.auth import decode_access_token
from app.db import fetch_profile, update_profile

router = APIRouter(prefix="/api/user", tags=["user"])


def _get_current_user_id(request: Request) -> str:
    auth = request.headers.get("Authorization")
    if not auth or not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization")
    token = auth[7:].strip()
    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user_id


def get_current_user_id_optional(request: Request) -> Optional[str]:
    """Return current user id if valid Bearer token present, else None. For optional auth on game routes."""
    auth = request.headers.get("Authorization")
    if not auth or not auth.startswith("Bearer "):
        return None
    token = auth[7:].strip()
    return decode_access_token(token)


@router.get("/{user_id}/profile")
async def get_profile(user_id: str) -> dict:
    """Get user profile from the database.

    Returns 404 if user not found or DATABASE_URL is not set.
    """
    profile = await fetch_profile(user_id)
    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="User not found. Sign in or create an account.",
        )
    return profile


@router.patch("/{user_id}/profile")
async def patch_profile(user_id: str, request: Request) -> dict:
    """Update the current user's profile (username and/or avatar_url). Requires auth; only the profile owner can update."""
    current_id = _get_current_user_id(request)
    if current_id != user_id:
        raise HTTPException(status_code=403, detail="You can only update your own profile")
    body = await request.json()
    updates = {k: body[k] for k in ("username", "avatar_url") if k in body}
    if not updates:
        profile = await fetch_profile(user_id)
        if profile is None:
            raise HTTPException(status_code=404, detail="User not found")
        return profile
    await update_profile(user_id, updates)
    profile = await fetch_profile(user_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="User not found")
    return profile


ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB


@router.post("/me/avatar")
async def upload_avatar(request: Request, file: UploadFile = File(...)) -> dict:
    """Upload an image as the current user's avatar. Requires auth. Replaces existing avatar."""
    user_id = _get_current_user_id(request)
    content_type = file.content_type or ""
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Use JPEG, PNG, or WebP.",
        )
    ext = ".jpg" if "jpeg" in content_type else ".png" if "png" in content_type else ".webp"
    data = await file.read()
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=400,
            detail="Image too large. Maximum size is 2 MB.",
        )
    # backend/app/routes -> backend/static/avatars
    static_dir = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "static", "avatars")
    )
    os.makedirs(static_dir, exist_ok=True)
    filename = f"{user_id}{ext}"
    path = os.path.join(static_dir, filename)
    with open(path, "wb") as f:
        f.write(data)
    base_url = str(request.base_url).rstrip("/")
    avatar_url = f"{base_url}/static/avatars/{filename}"
    await update_profile(user_id, {"avatar_url": avatar_url})
    profile = await fetch_profile(user_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="User not found")
    return profile
