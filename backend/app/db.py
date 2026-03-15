"""Database connection pool for PostgreSQL (Supabase or any Postgres).

Uses DATABASE_URL from config. When not set, pool is None and routes return empty/404.
"""

import json as _json
import os
from typing import Any, Dict, List, Optional, Tuple

import asyncpg

_pool: Optional[asyncpg.Pool] = None


def get_database_url() -> str:
    return os.environ.get("DATABASE_URL", "").strip()


def is_db_configured() -> bool:
    return bool(get_database_url())


async def get_pool() -> Optional[asyncpg.Pool]:
    """Return a connection pool if DATABASE_URL is set. Caller must check for None."""
    global _pool
    url = get_database_url()
    if not url:
        return None
    if _pool is None:
        _pool = await asyncpg.create_pool(url, min_size=1, max_size=5, command_timeout=10)
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def _game_api_to_db(game: str) -> Optional[str]:
    """Map API game param to DB game_type / leaderboard_cache.game."""
    if game == "global":
        return None  # aggregate all
    if game == "prompt-master":
        return "prompt_master"
    if game == "hallucination-hunter":
        return "hallucination_hunter"
    if game == "bug-hunter":
        return "bug_hunter"
    return game.replace("-", "_") if game else None


async def fetch_leaderboard(
    game: str, limit: int, offset: int
) -> Tuple[List[dict], int]:
    """
    Return (list of leaderboard entries, total count).
    Each entry: rank, user_id, username, total_score, level, avatar_url.
    """
    pool = await get_pool()
    if pool is None:
        return [], 0

    db_game = _game_api_to_db(game)

    async with pool.acquire() as conn:
        if db_game is None:
            # Global: aggregate total_score per user from leaderboard_cache
            rows = await conn.fetch(
                """
                WITH totals AS (
                    SELECT user_id, SUM(total_score)::int AS total_score
                    FROM leaderboard_cache
                    GROUP BY user_id
                ),
                ranked AS (
                    SELECT u.id, u.username, u.avatar_url, u.level, t.total_score,
                           ROW_NUMBER() OVER (ORDER BY t.total_score DESC) AS rn
                    FROM totals t
                    JOIN users u ON u.id = t.user_id
                )
                SELECT id AS user_id, username, avatar_url, level, total_score, rn AS rank
                FROM ranked
                ORDER BY rank
                LIMIT $1 OFFSET $2
                """,
                limit,
                offset,
            )
            count_row = await conn.fetchrow(
                "SELECT COUNT(DISTINCT user_id)::int AS c FROM leaderboard_cache"
            )
        else:
            # Per-game: from leaderboard_cache for this game
            rows = await conn.fetch(
                """
                SELECT lc.user_id, u.username, u.avatar_url, u.level, lc.total_score, lc.rank
                FROM leaderboard_cache lc
                JOIN users u ON u.id = lc.user_id
                WHERE lc.game = $1
                ORDER BY lc.rank ASC NULLS LAST, lc.total_score DESC
                LIMIT $2 OFFSET $3
                """,
                db_game,
                limit,
                offset,
            )
            count_row = await conn.fetchrow(
                "SELECT COUNT(*)::int AS c FROM leaderboard_cache WHERE game = $1",
                db_game,
            )

        total = count_row["c"] if count_row else 0
        entries = [
            {
                "rank": int(r["rank"]) if r.get("rank") is not None else offset + i + 1,
                "user_id": str(r["user_id"]),
                "username": r["username"],
                "total_score": int(r["total_score"]),
                "level": int(r["level"]),
                "avatar_url": r["avatar_url"],
            }
            for i, r in enumerate(rows)
        ]
        return entries, total


async def fetch_profile(user_id: str) -> Optional[dict]:
    """
    Return profile dict for user_id or None if not found.
    Includes: user_id, username, avatar_url, level, title, total_xp, xp_to_next_level,
    skills, achievements, recent_games.
    """
    pool = await get_pool()
    if pool is None:
        return None

    async with pool.acquire() as conn:
        user_row = await conn.fetchrow(
            "SELECT id, username, avatar_url, level, total_xp, title FROM users WHERE id = $1",
            user_id,
        )
        if user_row is None:
            return None

        # XP for current level: chunk needed to go from current to next. Progress = xp_into_current / xp_for_next.
        level = user_row["level"]
        xp_for_next = 50 * (level + 1) * (level + 2) // 2
        total_xp = user_row["total_xp"]
        xp_at_level_start = _cumulative_xp_at_level(level)
        xp_into_current_level = max(0, total_xp - xp_at_level_start)

        # Achievements: return full catalog with unlocked status
        ach_rows = await conn.fetch(
            "SELECT achievement, unlocked_at FROM achievements WHERE user_id = $1 ORDER BY unlocked_at DESC",
            user_id,
        )
        def _iso_utc(dt) -> str:
            s = dt.isoformat()
            if s.endswith("+00:00"):
                return s[:-6] + "Z"
            if "Z" not in s and "+" not in s:
                return s + "Z"
            return s

        unlocked_map = {}
        for r in ach_rows:
            key = getattr(r["achievement"], "value", None) or str(r["achievement"])
            unlocked_map[key] = _iso_utc(r["unlocked_at"])
        achievements = []
        for badge in ACHIEVEMENT_CATALOG:
            unlocked_at = unlocked_map.get(badge["type"])
            achievements.append({
                "type": badge["type"],
                "name": badge["name"],
                "description": badge["description"],
                "icon": badge["icon"],
                "category": badge["category"],
                "unlocked": unlocked_at is not None,
                "unlocked_at": unlocked_at,
            })

        # Recent scores (last 10)
        score_rows = await conn.fetch(
            """
            SELECT game, score, xp_earned, created_at
            FROM scores
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT 10
            """,
            user_id,
        )
        recent_games = [
            {
                "game": _game_db_to_api(r["game"]),
                "score": r["score"],
                "xp_earned": r["xp_earned"],
                "played_at": _iso_utc(r["created_at"]),
            }
            for r in score_rows
        ]

        # Skills from actual scores: average score per skill category (game → skill mapping)
        all_score_rows = await conn.fetch(
            "SELECT game, score FROM scores WHERE user_id = $1",
            user_id,
        )
        skills = _compute_skills_from_scores(all_score_rows)

        return {
            "user_id": str(user_row["id"]),
            "username": user_row["username"],
            "avatar_url": user_row["avatar_url"],
            "level": level,
            "title": user_row["title"] or _level_to_title(level),
            "total_xp": total_xp,
            "xp_to_next_level": xp_for_next,
            "xp_into_current_level": xp_into_current_level,
            "skills": skills,
            "achievements": achievements,
            "recent_games": recent_games,
        }


async def update_profile(user_id: str, updates: Dict[str, Any]) -> bool:
    """
    Update user profile. `updates` may contain 'username' and/or 'avatar_url'.
    Only these keys are applied. avatar_url may be None to clear.
    Returns True if the update ran successfully.
    """
    pool = await get_pool()
    if pool is None:
        return False
    allowed = {"username", "avatar_url"}
    set_pairs: List[Tuple[str, Any]] = []
    for k, v in updates.items():
        if k not in allowed:
            continue
        if k == "username" and v is not None:
            set_pairs.append(("username", v))
        elif k == "avatar_url":
            set_pairs.append(("avatar_url", v.strip() if v and isinstance(v, str) else None))
    if not set_pairs:
        return True
    async with pool.acquire() as conn:
        set_clause = ", ".join(f"{k} = ${i}" for i, (k, _) in enumerate(set_pairs, start=2))
        values = [user_id] + [v for _, v in set_pairs]
        await conn.execute(
            f"UPDATE users SET {set_clause} WHERE id = $1",
            *values,
        )
        return True


def _game_to_skill(game_val: Any) -> Optional[str]:
    """Map DB game_type to one of: prompting, debugging, creativity, safety."""
    game_str = game_val.value if hasattr(game_val, "value") else str(game_val)
    mapping = {
        "prompt_master": "prompting",
        "hallucination_hunter": "safety",
        "bug_hunter": "debugging",
        "prompt_artist": "creativity",
        "ai_escape_room": "creativity",
        "prompt_battle": "prompting",
        "reverse_prompt": "prompting",
        "prompt_speedrun": "prompting",
        "bias_buster": "safety",
        "ai_detective": "creativity",
        "cot_coach": "prompting",
        "code_optimizer": "debugging",
        "debate_arena": "prompting",
        "injection_defender": "safety",
        "jailbreak_guardian": "safety",
        "startup_builder": "creativity",
        "story_dungeon": "creativity",
        "speed_prompting": "prompting",
        "app_builder": "creativity",
        "escape_room": "creativity",
    }
    return mapping.get(game_str)


def _compute_skills_from_scores(rows: list) -> Dict[str, int]:
    """Aggregate scores by skill; return dict with keys prompting, debugging, creativity, safety (0-100)."""
    buckets: Dict[str, List[int]] = {
        "prompting": [],
        "debugging": [],
        "creativity": [],
        "safety": [],
    }
    for r in rows:
        skill = _game_to_skill(r["game"])
        if skill and skill in buckets:
            buckets[skill].append(min(100, max(0, r["score"])))
    return {
        k: int(round(sum(v) / len(v))) if v else 0
        for k, v in buckets.items()
    }


ACHIEVEMENT_CATALOG: List[Dict[str, Any]] = [
    # Milestone: games played
    {"type": "first_game",          "name": "First Steps",         "description": "Play your first game",                        "icon": "rocket",       "category": "milestone"},
    {"type": "ten_games",           "name": "Getting Hooked",      "description": "Play 10 games",                               "icon": "fire",         "category": "milestone"},
    {"type": "fifty_games",         "name": "Dedicated Player",    "description": "Play 50 games",                               "icon": "trophy",       "category": "milestone"},
    {"type": "hundred_games",       "name": "Centurion",           "description": "Play 100 games",                              "icon": "crown",        "category": "milestone"},
    # Milestone: XP
    {"type": "xp_1000",             "name": "Rising Star",         "description": "Earn 1,000 total XP",                         "icon": "star",         "category": "milestone"},
    {"type": "xp_5000",             "name": "Powerhouse",          "description": "Earn 5,000 total XP",                         "icon": "zap",          "category": "milestone"},
    {"type": "xp_10000",            "name": "Legend",              "description": "Earn 10,000 total XP",                        "icon": "gem",          "category": "milestone"},
    # Mastery: perfect scores
    {"type": "perfect_score",       "name": "Flawless",            "description": "Score 100 on any game",                       "icon": "target",       "category": "mastery"},
    {"type": "five_perfects",       "name": "Perfectionist",       "description": "Score 100 on 5 different games",              "icon": "bullseye",     "category": "mastery"},
    # Mastery: skill-specific
    {"type": "prompt_master",       "name": "Prompt Master",       "description": "Average 80+ in Prompting skill",              "icon": "pencil",       "category": "mastery"},
    {"type": "hallucination_hunter","name": "Hallucination Hunter","description": "Average 80+ in Safety skill",                 "icon": "shield",       "category": "mastery"},
    {"type": "bug_squasher",        "name": "Bug Squasher",        "description": "Average 80+ in Debugging skill",              "icon": "bug",          "category": "mastery"},
    {"type": "creative_genius",     "name": "Creative Genius",     "description": "Average 80+ in Creativity skill",             "icon": "palette",      "category": "mastery"},
    {"type": "safety_sentinel",     "name": "Safety Sentinel",     "description": "Score 90+ on 3 safety games",                 "icon": "lock",         "category": "mastery"},
    # Streak
    {"type": "streak_3",            "name": "On a Roll",           "description": "Score 70+ on 3 games in a row",               "icon": "flame",        "category": "streak"},
    {"type": "streak_7",            "name": "Unstoppable",         "description": "Score 70+ on 7 games in a row",               "icon": "lightning",    "category": "streak"},
    {"type": "streak_master",       "name": "Streak Master",       "description": "Score 70+ on 15 games in a row",              "icon": "infinity",     "category": "streak"},
    # Exploration
    {"type": "explorer_3",          "name": "Curious Mind",        "description": "Play 3 different game types",                  "icon": "compass",      "category": "exploration"},
    {"type": "explorer_5",          "name": "Adventurer",          "description": "Play 5 different game types",                  "icon": "map",          "category": "exploration"},
    {"type": "explorer_10",         "name": "Polymath",            "description": "Play 10 different game types",                 "icon": "globe",        "category": "exploration"},
    # Speed
    {"type": "speed_demon",         "name": "Speed Demon",         "description": "Complete a speed game in under 10 seconds",    "icon": "timer",        "category": "speed"},
    {"type": "lightning_fast",      "name": "Lightning Fast",      "description": "Score 90+ on a speed game under 15 seconds",   "icon": "bolt",         "category": "speed"},
    # Excellence
    {"type": "high_roller",         "name": "High Roller",         "description": "Score 90+ on 10 different games",              "icon": "medal",        "category": "excellence"},
    {"type": "ai_architect",        "name": "AI Architect",        "description": "Reach level 21",                               "icon": "cpu",          "category": "excellence"},
    # Special
    {"type": "night_owl",           "name": "Night Owl",           "description": "Play a game between midnight and 5 AM",        "icon": "moon",         "category": "special"},
    {"type": "early_bird",          "name": "Early Bird",          "description": "Play a game between 5 AM and 7 AM",            "icon": "sunrise",      "category": "special"},
]

_ACHIEVEMENT_MAP = {a["type"]: a for a in ACHIEVEMENT_CATALOG}


def _achievement_name(achievement: Any) -> str:
    key = achievement.value if hasattr(achievement, "value") else str(achievement)
    entry = _ACHIEVEMENT_MAP.get(key)
    return entry["name"] if entry else key.replace("_", " ").title()


def _game_db_to_api(game: Any) -> str:
    g = game.value if hasattr(game, "value") else str(game)
    return g.replace("_", "-")


def _level_to_title(level: int) -> str:
    if level >= 21:
        return "AI Architect"
    if level >= 16:
        return "AI Engineer"
    if level >= 11:
        return "AI Builder"
    if level >= 6:
        return "Prompt Apprentice"
    return "AI Novice"


def _cumulative_xp_at_level(level: int) -> int:
    """Total XP required to reach the start of this level (1-based). Level 1 = 0, Level 2 = 150, Level 3 = 450, etc."""
    if level <= 1:
        return 0
    total = 0
    for L in range(1, level):
        total += 50 * (L + 1) * (L + 2) // 2
    return total


def _xp_to_level(total_xp: int) -> int:
    """Compute level (1-based) from cumulative total_xp. Matches profile xp_to_next_level formula."""
    level = 1
    xp_used = 0
    while True:
        xp_for_next = 50 * (level + 1) * (level + 2) // 2
        if xp_used + xp_for_next > total_xp:
            break
        xp_used += xp_for_next
        level += 1
    return level


async def record_score(
    user_id: str,
    game_api: str,
    challenge_id: str,
    score: int,
    breakdown: Optional[Dict[str, Any]] = None,
    xp_earned: int = 0,
    prompt_used: Optional[str] = None,
    ai_response: Optional[str] = None,
    time_seconds: Optional[float] = None,
) -> bool:
    """
    Insert a score row, update user total_xp/level, and update leaderboard cache.
    Returns True if successful. No-op if pool is None or game_api does not map to a valid game_type.
    """
    pool = await get_pool()
    if pool is None:
        return False
    db_game = _game_api_to_db(game_api)
    if db_game is None:
        return False
    breakdown = breakdown or {}
    if time_seconds is not None:
        breakdown = {**breakdown, "time_seconds": time_seconds}
    score = min(100, max(0, score))
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO scores (user_id, game, challenge_id, score, breakdown, prompt_used, ai_response, xp_earned)
            VALUES ($1, $2::game_type, $3, $4, $5, $6, $7, $8)
            """,
            user_id,
            db_game,
            challenge_id,
            score,
            _json.dumps(breakdown),
            prompt_used,
            ai_response,
            xp_earned,
        )
        await conn.execute(
            "UPDATE users SET total_xp = total_xp + $2, updated_at = NOW() WHERE id = $1",
            user_id,
            xp_earned,
        )
        # Recompute level from new total_xp
        row = await conn.fetchrow("SELECT total_xp FROM users WHERE id = $1", user_id)
        if row:
            new_level = _xp_to_level(row["total_xp"])
            await conn.execute("UPDATE users SET level = $2 WHERE id = $1", user_id, new_level)
        # Upsert leaderboard_cache for this game
        await conn.execute(
            """
            INSERT INTO leaderboard_cache (user_id, game, total_score, updated_at)
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT (user_id, game) DO UPDATE SET
                total_score = leaderboard_cache.total_score + EXCLUDED.total_score,
                updated_at = NOW()
            """,
            user_id,
            db_game,
            score,
        )
        # Recompute ranks for this game
        await conn.execute(
            """
            WITH ranked AS (
                SELECT user_id, ROW_NUMBER() OVER (ORDER BY total_score DESC) AS rn
                FROM leaderboard_cache WHERE game = $1
            )
            UPDATE leaderboard_cache lc SET rank = ranked.rn
            FROM ranked WHERE lc.game = $1 AND lc.user_id = ranked.user_id
            """,
            db_game,
        )
    return True


async def check_and_award_achievements(user_id: str) -> None:
    """
    Evaluate all achievement conditions for the user and insert any newly unlocked achievements.
    Call after record_score when the user has just completed a game.
    """
    pool = await get_pool()
    if pool is None:
        return
    async with pool.acquire() as conn:
        user_row = await conn.fetchrow(
            "SELECT total_xp, level FROM users WHERE id = $1", user_id
        )
        if not user_row:
            return
        total_xp = user_row["total_xp"] or 0
        level = user_row["level"] or 1
        existing = await conn.fetch(
            "SELECT achievement FROM achievements WHERE user_id = $1", user_id
        )
        unlocked_set = {r["achievement"].value if hasattr(r["achievement"], "value") else str(r["achievement"]) for r in existing}
        scores_rows = await conn.fetch(
            "SELECT game, score, breakdown, created_at FROM scores WHERE user_id = $1 ORDER BY created_at ASC",
            user_id,
        )
    total_games = len(scores_rows)
    if total_games == 0:
        return
    games_list = [r["game"].value if hasattr(r["game"], "value") else str(r["game"]) for r in scores_rows]
    distinct_games = list(dict.fromkeys(games_list))
    num_distinct = len(distinct_games)
    perfect_games = set(g for g, r in zip(games_list, scores_rows) if r["score"] >= 100)
    num_perfect_distinct = len(perfect_games)
    high_games = set(g for g, r in zip(games_list, scores_rows) if r["score"] >= 90)
    num_high_distinct = len(high_games)
    safety_games = {"hallucination_hunter", "bias_buster", "injection_defender", "jailbreak_guardian"}
    safety_scores = [
        r["score"] for g, r in zip(games_list, scores_rows)
        if g in safety_games and r["score"] >= 90
    ]
    safety_90_count = len(safety_scores)
    # Streak: consecutive games with score >= 70 (from most recent backwards)
    streak = 0
    for r in reversed(scores_rows):
        if r["score"] >= 70:
            streak += 1
        else:
            break
    # Speed: last score may have time_seconds in breakdown
    raw_bd = scores_rows[-1]["breakdown"] if scores_rows else {}
    last_breakdown = _json.loads(raw_bd) if isinstance(raw_bd, str) else (raw_bd if isinstance(raw_bd, dict) else {})
    time_seconds = last_breakdown.get("time_seconds") if isinstance(last_breakdown, dict) else None
    speed_games = {"speed_prompting", "prompt_speedrun"}
    last_game = games_list[-1] if games_list else None
    last_score = scores_rows[-1]["score"] if scores_rows else 0
    # Hour for night_owl / early_bird from most recent score
    last_created = scores_rows[-1]["created_at"] if scores_rows else None
    hour = last_created.hour if last_created else 12

    # Skills (same logic as profile): average per skill
    skill_avgs = _compute_skills_from_scores([{"game": r["game"], "score": r["score"]} for r in scores_rows])
    prompt_avg = skill_avgs.get("prompting", 0)
    safety_avg = skill_avgs.get("safety", 0)
    debug_avg = skill_avgs.get("debugging", 0)
    creativity_avg = skill_avgs.get("creativity", 0)

    to_award: List[str] = []
    if "first_game" not in unlocked_set and total_games >= 1:
        to_award.append("first_game")
    if "ten_games" not in unlocked_set and total_games >= 10:
        to_award.append("ten_games")
    if "fifty_games" not in unlocked_set and total_games >= 50:
        to_award.append("fifty_games")
    if "hundred_games" not in unlocked_set and total_games >= 100:
        to_award.append("hundred_games")
    if "xp_1000" not in unlocked_set and total_xp >= 1000:
        to_award.append("xp_1000")
    if "xp_5000" not in unlocked_set and total_xp >= 5000:
        to_award.append("xp_5000")
    if "xp_10000" not in unlocked_set and total_xp >= 10000:
        to_award.append("xp_10000")
    if "perfect_score" not in unlocked_set and num_perfect_distinct >= 1:
        to_award.append("perfect_score")
    if "five_perfects" not in unlocked_set and num_perfect_distinct >= 5:
        to_award.append("five_perfects")
    if "prompt_master" not in unlocked_set and prompt_avg >= 80:
        to_award.append("prompt_master")
    if "hallucination_hunter" not in unlocked_set and safety_avg >= 80:
        to_award.append("hallucination_hunter")
    if "bug_squasher" not in unlocked_set and debug_avg >= 80:
        to_award.append("bug_squasher")
    if "creative_genius" not in unlocked_set and creativity_avg >= 80:
        to_award.append("creative_genius")
    if "safety_sentinel" not in unlocked_set and safety_90_count >= 3:
        to_award.append("safety_sentinel")
    if "streak_3" not in unlocked_set and streak >= 3:
        to_award.append("streak_3")
    if "streak_7" not in unlocked_set and streak >= 7:
        to_award.append("streak_7")
    if "streak_master" not in unlocked_set and streak >= 15:
        to_award.append("streak_master")
    if "explorer_3" not in unlocked_set and num_distinct >= 3:
        to_award.append("explorer_3")
    if "explorer_5" not in unlocked_set and num_distinct >= 5:
        to_award.append("explorer_5")
    if "explorer_10" not in unlocked_set and num_distinct >= 10:
        to_award.append("explorer_10")
    if "speed_demon" not in unlocked_set and time_seconds is not None and last_game in speed_games and time_seconds < 10:
        to_award.append("speed_demon")
    if "lightning_fast" not in unlocked_set and time_seconds is not None and last_game in speed_games and time_seconds < 15 and last_score >= 90:
        to_award.append("lightning_fast")
    if "high_roller" not in unlocked_set and num_high_distinct >= 10:
        to_award.append("high_roller")
    if "ai_architect" not in unlocked_set and level >= 21:
        to_award.append("ai_architect")
    if "night_owl" not in unlocked_set and (hour >= 0 and hour < 5):
        to_award.append("night_owl")
    if "early_bird" not in unlocked_set and (hour >= 5 and hour < 7):
        to_award.append("early_bird")

    if not to_award:
        return
    async with pool.acquire() as conn:
        for ach in to_award:
            await conn.execute(
                "INSERT INTO achievements (user_id, achievement) VALUES ($1, $2::achievement_type) ON CONFLICT (user_id, achievement) DO NOTHING",
                user_id,
                ach,
            )
