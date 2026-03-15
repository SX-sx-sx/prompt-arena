"""Leaderboard API routes.

Production: all data from the database (leaderboard_cache or aggregated).
When DATABASE_URL is not set, returns empty list.
"""

from fastapi import APIRouter

from app.db import fetch_leaderboard

router = APIRouter(prefix="/api", tags=["leaderboard"])


@router.get("/leaderboard")
async def get_leaderboard(game: str = "global", limit: int = 20, offset: int = 0) -> dict:
    """Get leaderboard entries from the database.

    Uses leaderboard_cache (or global aggregate). Returns empty list when DB not configured.
    """
    limit = max(1, min(100, limit))
    offset = max(0, offset)
    entries, total = await fetch_leaderboard(game, limit, offset)
    return {"entries": entries, "total": total}
