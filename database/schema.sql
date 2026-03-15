-- PromptArena Database Schema
-- Run this in Supabase SQL Editor or your PostgreSQL instance
-- Compatible with PostgreSQL 12+ (uses pgcrypto for gen_random_uuid on PG 12).

-- Note: auth.users is provided by Supabase. For local dev without Supabase,
-- you may need to create a minimal users table or skip auth references.

-- Required for gen_random_uuid() on PostgreSQL 12; no-op on 13+ where it is built-in
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE game_type AS ENUM (
    'prompt_master',
    'hallucination_hunter',
    'bug_hunter',
    'prompt_artist',
    'ai_escape_room',
    'prompt_battle',
    'reverse_prompt',
    'prompt_speedrun',
    'bias_buster',
    'ai_detective',
    'cot_coach',
    'code_optimizer',
    'debate_arena',
    'injection_defender',
    'jailbreak_guardian',
    'escape_room',
    'startup_builder',
    'story_dungeon',
    'speed_prompting',
    'app_builder'
);

CREATE TYPE achievement_type AS ENUM (
    -- Milestone: games played
    'first_game',
    'ten_games',
    'fifty_games',
    'hundred_games',
    -- Milestone: XP
    'xp_1000',
    'xp_5000',
    'xp_10000',
    -- Mastery: perfect scores
    'perfect_score',
    'five_perfects',
    -- Mastery: skill-specific
    'prompt_master',
    'hallucination_hunter',
    'bug_squasher',
    'creative_genius',
    'safety_sentinel',
    -- Streak
    'streak_3',
    'streak_7',
    'streak_master',
    -- Exploration: try different games
    'explorer_3',
    'explorer_5',
    'explorer_10',
    -- Speed
    'speed_demon',
    'lightning_fast',
    -- Excellence
    'high_roller',
    'ai_architect',
    -- Special
    'night_owl',
    'early_bird'
);

-- Users (extends Supabase auth.users - for local dev, create standalone)
CREATE TABLE IF NOT EXISTS public.users (
    id          UUID PRIMARY KEY,
    username    TEXT UNIQUE NOT NULL,
    avatar_url  TEXT,
    level       INTEGER NOT NULL DEFAULT 1,
    total_xp    INTEGER NOT NULL DEFAULT 0,
    title       TEXT NOT NULL DEFAULT 'AI Novice',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_username ON public.users(username);
CREATE INDEX IF NOT EXISTS idx_users_total_xp ON public.users(total_xp DESC);

-- Local auth (no Supabase): credentials for signup/login when using backend-only auth
CREATE TABLE IF NOT EXISTS public.local_auth (
    user_id      UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    email        TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_local_auth_email ON public.local_auth(email);

-- Password reset tokens (for forgot-password flow; no email sending by default)
CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
    token       TEXT PRIMARY KEY,
    user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_password_reset_expires ON public.password_reset_tokens(expires_at);

-- Game sessions
CREATE TABLE public.game_sessions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID REFERENCES public.users(id) ON DELETE SET NULL,
    game         game_type NOT NULL,
    started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    total_score  INTEGER,
    total_xp     INTEGER,
    rounds       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_sessions_user ON public.game_sessions(user_id);
CREATE INDEX idx_sessions_game ON public.game_sessions(game);
CREATE INDEX idx_sessions_completed ON public.game_sessions(completed_at DESC);

-- Scores
CREATE TABLE public.scores (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id    UUID REFERENCES public.game_sessions(id) ON DELETE CASCADE,
    user_id       UUID REFERENCES public.users(id) ON DELETE SET NULL,
    game          game_type NOT NULL,
    challenge_id  TEXT NOT NULL,
    score         INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    breakdown     JSONB NOT NULL DEFAULT '{}',
    prompt_used   TEXT,
    ai_response   TEXT,
    xp_earned     INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_scores_user ON public.scores(user_id);
CREATE INDEX idx_scores_game ON public.scores(game);
CREATE INDEX idx_scores_session ON public.scores(session_id);
CREATE INDEX idx_scores_created ON public.scores(created_at DESC);

-- Achievements
CREATE TABLE public.achievements (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    achievement      achievement_type NOT NULL,
    unlocked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, achievement)
);

CREATE INDEX idx_achievements_user ON public.achievements(user_id);

-- Leaderboard cache
CREATE TABLE public.leaderboard_cache (
    user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    game         TEXT NOT NULL,
    total_score  INTEGER NOT NULL DEFAULT 0,
    rank         INTEGER,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game)
);

CREATE INDEX idx_leaderboard_game_rank ON public.leaderboard_cache(game, rank);

-- Hallucination statements (game data)
CREATE TABLE public.hallucination_statements (
    id           TEXT PRIMARY KEY,
    statement    TEXT NOT NULL,
    is_correct   BOOLEAN NOT NULL,
    category     TEXT NOT NULL,
    explanation  TEXT NOT NULL,
    difficulty   TEXT NOT NULL DEFAULT 'medium',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_statements_category ON public.hallucination_statements(category);

-- Bug challenges (game data)
CREATE TABLE public.bug_challenges (
    id             TEXT PRIMARY KEY,
    language       TEXT NOT NULL,
    code           TEXT NOT NULL,
    bug_type       TEXT NOT NULL,
    difficulty     TEXT NOT NULL DEFAULT 'medium',
    correct_code   TEXT NOT NULL,
    explanation    TEXT NOT NULL,
    hint           TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bugs_language ON public.bug_challenges(language);
CREATE INDEX idx_bugs_difficulty ON public.bug_challenges(difficulty);

-- Prompt challenges (game data)
CREATE TABLE public.prompt_challenges (
    id          TEXT PRIMARY KEY,
    task        TEXT NOT NULL,
    category    TEXT NOT NULL,
    difficulty  TEXT NOT NULL DEFAULT 'medium',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_prompts_difficulty ON public.prompt_challenges(difficulty);
CREATE INDEX idx_prompts_category ON public.prompt_challenges(category);
