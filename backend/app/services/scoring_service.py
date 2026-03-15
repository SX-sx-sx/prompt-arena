"""XP calculation and scoring utilities."""

DIFFICULTY_MULTIPLIERS = {"easy": 1.0, "medium": 1.5, "hard": 2.0}
BASE_XP = {"easy": 20, "medium": 30, "hard": 40}


def calculate_xp(score: int, difficulty: str) -> int:
    """Calculate XP earned from a score."""
    multiplier = DIFFICULTY_MULTIPLIERS.get(difficulty, 1.0)
    base = BASE_XP.get(difficulty, 30)
    return int(base * (score / 100) * multiplier)


def calculate_bug_hunter_xp(overall_score: int, difficulty: str) -> int:
    """Calculate XP for Bug Hunter game."""
    return calculate_xp(overall_score, difficulty)
