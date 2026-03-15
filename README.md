# PromptArena

**Master AI by playing.** A gamified platform that teaches prompt engineering and AI literacy through 18 interactive challenges.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-12+-336791?logo=postgresql)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Python](https://img.shields.io/badge/Python-3.8+-3776AB?logo=python)

---

## What is PromptArena?

PromptArena is a full-stack web application where users learn to work with AI through hands-on gameplay rather than passive tutorials. Each of the 18 games targets a different AI skill -- from writing effective prompts and debugging code with AI, to detecting hallucinations, defending against prompt injection attacks, and building entire applications through conversation.

Players earn XP, climb through five rank tiers (AI Novice through AI Architect), unlock 26 achievement badges, and compete on global and per-game leaderboards. An LLM evaluates every submission in real time, providing scores, breakdowns, and constructive feedback.

Under the hood, a smart dual-provider routing engine dispatches LLM calls to OpenRouter for fast text generation and to a local Ollama model for structured JSON scoring, with adaptive failover between them.

---

## Screenshots

| Landing | Game Library |
|--------|--------------|
| ![Landing page](docs/screenshots/landing.png) | ![Game library](docs/screenshots/games.png) |
| *Landing page — tagline, example prompts, Start Playing / Explore Games* | *AI Game Library — 18 games with difficulty and Play buttons* |

| Leaderboard | Profile |
|-------------|---------|
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Profile](docs/screenshots/profile.png) |
| *Global and per-game rankings, top 3 podium, level and XP* | *User level, XP progress, skills radar (Prompting, Debugging, Creativity, Safety)* |

| Achievements | Recent Games |
|--------------|--------------|
| ![Achievements](docs/screenshots/achievements.png) | ![Recent Games](docs/screenshots/recent-games.png) |
| *26 achievement badges — unlocked (cyan) and locked* | *Recent game sessions with score, XP earned, and date* |

---

## Games

### Beginner

| Game | Difficulty | Description |
|------|------------|-------------|
| **Prompt Master** | Easy | Write prompts that produce the best AI output for a given task |
| **Hallucination Hunter** | Medium | Spot incorrect claims in AI-generated statements |
| **Reverse Prompt** | Medium | Guess the original prompt from an AI's output |
| **Bias Buster** | Medium | Identify bias types in AI-generated passages |
| **AI Detective** | Medium | Determine whether content is human-written or AI-generated |

### Technical

| Game | Difficulty | Description |
|------|------------|-------------|
| **Bug Hunter** | Hard | Debug code by writing the right prompt for the AI fixer |
| **Chain-of-Thought Coach** | Medium | Get the AI to show step-by-step reasoning |
| **AI Code Optimizer** | Medium | Prompt the AI to produce cleaner, faster code |
| **Prompt Injection Defender** | Hard | Write a system prompt that protects a secret from extraction |
| **Jailbreak Guardian** | Hard | Design a system prompt that blocks jailbreaks but allows normal queries |
| **AI App Builder** | Hard | Build complete applications through multi-step AI conversation |

### Creative

| Game | Difficulty | Description |
|------|------------|-------------|
| **Prompt Artist** | Medium | Write prompts that generate images matching a target description |
| **AI Startup Builder** | Medium | Pitch a startup idea stage-by-stage with AI coaching |
| **AI Story Dungeon** | Easy | Co-author an interactive adventure story with the AI |

### Strategy

| Game | Difficulty | Description |
|------|------------|-------------|
| **Prompt Speedrun** | Medium | Complete a series of prompt tasks against the clock |
| **AI Debate Arena** | Medium | Argue your stance while the AI plays devil's advocate |
| **AI Escape Room** | Medium | Solve a chain of puzzles, using AI as your tool |
| **Speed Prompting** | Medium | Produce the highest-quality AI output within 30 seconds |

---

## Architecture

```mermaid
flowchart TB
    subgraph client [Browser]
        NextJS["Next.js 16 Frontend<br/>React 19 + Tailwind CSS 4"]
    end

    subgraph server [Backend Server]
        API["FastAPI REST API"]
        Auth["JWT Auth<br/>bcrypt + python-jose"]
        GameRoutes["Game Routes<br/>18 game endpoints"]
        LLMRouter["LLM Router"]
    end

    subgraph ai [AI Providers]
        OR["OpenRouter<br/>Fast text generation"]
        Ollama["Ollama Local LLM<br/>JSON scoring"]
    end

    subgraph db [PostgreSQL]
        Users["users + local_auth"]
        Scores["scores + game_sessions"]
        Achievements["achievements"]
        Leaderboard["leaderboard_cache"]
    end

    NextJS -->|"REST /api/*"| API
    API --> Auth
    API --> GameRoutes
    GameRoutes --> LLMRouter
    LLMRouter -->|"text tasks"| OR
    LLMRouter -->|"json tasks"| Ollama
    GameRoutes -->|"record scores"| Scores
    Auth -->|"verify / create"| Users
    GameRoutes -->|"check + award"| Achievements
    GameRoutes -->|"update rank"| Leaderboard
```

### Smart LLM Router

The routing engine dispatches each LLM call to the best provider based on task type, with adaptive switching and automatic failover.

```mermaid
flowchart LR
    Call["AI Function Call"] --> Classify{"Task type?"}
    Classify -->|"text<br/>generate, fix, describe"| Primary_OR["OpenRouter<br/>~2-5s"]
    Classify -->|"json<br/>evaluate, score, judge"| Primary_Local["Local Ollama<br/>~10-30s"]

    Primary_OR --> Tracker["ResponseTimeTracker<br/>rolling window of 20"]
    Primary_Local --> Tracker

    Primary_OR --> Check{"Latency > 45s<br/>or errors > 50%?"}
    Primary_Local --> Check

    Check -->|yes| Swap["Switch to<br/>other provider"]
    Check -->|no| Return["Return result"]

    Primary_OR --> Fail{"Failed?"}
    Primary_Local --> Fail
    Fail -->|yes| Fallback["Fallback to<br/>other provider"]
    Fail -->|no| Return
    Fallback --> Return
```

**Text functions** (routed to OpenRouter by default):
`generate_response`, `fix_code_with_ai`, `describe_image_from_prompt`, `check_speedrun_task_satisfied`

**JSON scoring functions** (routed to local LLM by default):
`evaluate_prompt`, `evaluate_bug_fix`, `evaluate_cot_response`, `evaluate_bias_buster_explanation`, `evaluate_code_optimization`, `debate_judge`, `evaluate_reverse_prompt`, `evaluate_prompt_artist_match`, `evaluate_app_builder`

---

## Tech Stack

**Frontend**
- Next.js 16 (App Router) with React 19
- TypeScript 5
- Tailwind CSS 4
- Framer Motion for animations
- Custom dark theme with CSS variables

**Backend**
- Python 3.8+ with FastAPI
- Uvicorn (ASGI server with hot reload)
- asyncpg for async PostgreSQL access
- OpenAI SDK (compatible with OpenRouter and Ollama)
- httpx for HTTP transport
- passlib + bcrypt for password hashing
- python-jose for JWT tokens

**Database**
- PostgreSQL 12+
- Tables: `users`, `local_auth`, `scores`, `game_sessions`, `achievements`, `leaderboard_cache`
- 20-value `game_type` enum, 26-value `achievement_type` enum

**AI**
- Dual-provider LLM router (OpenRouter + Ollama)
- Adaptive response-time tracking with automatic failover
- Robust JSON extraction with fallback scoring

---

## Project Structure

```
prompt-arena/
├── frontend/
│   ├── src/
│   │   ├── app/                    # Next.js App Router pages
│   │   │   ├── page.tsx            # Landing page
│   │   │   ├── login/ signup/      # Auth pages
│   │   │   ├── profile/            # User profile, XP, achievements
│   │   │   ├── leaderboard/        # Global + per-game rankings
│   │   │   └── games/              # 18 game pages
│   │   ├── components/
│   │   │   ├── layout/             # Navbar, Footer
│   │   │   ├── landing/            # HeroSection, GameLibraryPreview
│   │   │   ├── games/              # PromptBox, CodeEditor, ScorePanel
│   │   │   └── animations/         # NeuralBackground
│   │   ├── contexts/               # AuthContext (JWT + optional Supabase)
│   │   └── lib/                    # API client, constants, route definitions
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI entry point, CORS, routers
│   │   ├── config.py               # Pydantic settings from .env
│   │   ├── auth.py                 # JWT creation + verification, bcrypt
│   │   ├── db.py                   # Connection pool, profile, achievements, leaderboard
│   │   ├── routes/
│   │   │   ├── auth_routes.py      # /api/auth (signup, login, forgot-password)
│   │   │   ├── game_routes.py      # /api/games (all 18 games)
│   │   │   ├── leaderboard_routes.py
│   │   │   └── user_routes.py      # /api/user (profile, avatar upload)
│   │   ├── services/
│   │   │   ├── ai_service.py       # All LLM-powered functions
│   │   │   ├── llm_router.py       # Dual-provider routing engine
│   │   │   └── scoring_service.py  # XP and score calculation
│   │   ├── schemas/                # Pydantic request/response models
│   │   └── data/                   # 15 JSON files with game content
│   ├── requirements.txt
│   └── .env.example
├── database/
│   └── schema.sql                  # Full PostgreSQL schema
└── scripts/
    └── serve.sh                    # Service manager (setup, start, stop, etc.)
```

---

## Quick Start

### Prerequisites

- **Node.js** 18+
- **Python** 3.8+
- **PostgreSQL** 12+ (auto-installed by `serve.sh setup`, or use Supabase)
- **AI provider** -- at least one of:
  - [OpenRouter](https://openrouter.ai/) API key (free tier available)
  - [Ollama](https://ollama.com/) running locally with a pulled model

### Setup and Run

```bash
# Clone and enter the project
git clone <repo-url>
cd prompt-arena

# Full setup: installs Postgres, creates DB, installs deps
./scripts/serve.sh setup

# Configure your AI provider(s) in backend/.env
# (setup creates the file; edit it to add your keys)

# Start frontend (port 3000) and backend (port 8000)
./scripts/serve.sh start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Other Commands

| Command | Description |
|---------|-------------|
| `./scripts/serve.sh status` | Check if services are running |
| `./scripts/serve.sh stop` | Stop frontend and backend |
| `./scripts/serve.sh restart` | Stop then start |
| `./scripts/serve.sh check` | Verify endpoints respond |
| `./scripts/serve.sh setup-db` | Create DB and load schema only |
| `./scripts/serve.sh clear-db` | Drop and recreate the database |

Override ports: `FRONTEND_PORT=3001 BACKEND_PORT=8001 ./scripts/serve.sh start`

### Manual Start (alternative)

```bash
# Frontend
cd frontend && npm install && npm run dev

# Backend (in a separate terminal)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then edit .env with your keys
uvicorn app.main:app --reload --port 8000
```

> **Windows users:** Use Git Bash or WSL to run `serve.sh`. For the backend venv, use `.venv\Scripts\activate` instead of `source .venv/bin/activate`.

---

## Features

- **18 AI games** across four categories -- beginner, technical, creative, strategy
- **Real-time LLM evaluation** -- every submission is scored with breakdowns and feedback
- **XP and leveling** -- five rank tiers from AI Novice to AI Architect
- **26 achievements** -- milestones, mastery, streaks, exploration, speed, excellence, and special badges
- **Leaderboards** -- global and per-game rankings
- **Profile** -- avatar upload, skill radar (prompting, debugging, creativity, safety), game history
- **Smart LLM routing** -- dual-provider engine with adaptive failover between OpenRouter and local Ollama
- **Local-first auth** -- JWT-based signup/login with bcrypt; optional Supabase auth
- **One-command setup** -- `serve.sh` handles Postgres installation, schema loading, and service management

---

## Environment Variables

Create `backend/.env` from the provided example:

```bash
cp backend/.env.example backend/.env
```

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENROUTER_API_KEY` | One AI provider required | OpenRouter API key for fast text generation |
| `LOCAL_LLM_BASE_URL` | One AI provider required | Ollama endpoint, e.g. `http://localhost:11434/v1` |
| `LOCAL_LLM_MODEL` | No | Ollama model name (default: `llama3.2:3b`) |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `CORS_ORIGINS` | No | Allowed origins (default: `http://localhost:3000`, use `*` for WSL) |
| `LOCAL_AUTH_SECRET` | Production only | JWT signing secret (default provided for dev) |

When both `OPENROUTER_API_KEY` and `LOCAL_LLM_BASE_URL` are set, the LLM router uses both providers simultaneously -- OpenRouter for text generation, local model for JSON scoring.

### Authentication Options

- **Local auth (default):** Works out of the box. Users stored in PostgreSQL.
- **Supabase auth:** Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `frontend/.env.local`.

### Database Options

- **Local Postgres (recommended):** `./scripts/serve.sh setup` installs and configures everything automatically.
- **Supabase:** Run `database/schema.sql` in the Supabase SQL Editor and set `DATABASE_URL` to your Supabase Postgres connection string.

---




