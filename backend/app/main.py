"""FastAPI application entry point."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.db import close_pool
from app.routes.auth_routes import router as auth_router
from app.routes.game_routes import router as game_router
from app.routes.leaderboard_routes import router as leaderboard_router
from app.routes.user_routes import router as user_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await close_pool()


app = FastAPI(
    title="PromptArena API",
    description="AI Literacy Game Platform",
    version="0.1.0",
    lifespan=lifespan,
)

settings = get_settings()

_cors_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
if "*" in _cors_origins:
    allow_origins = ["*"]
else:
    allow_origins = _cors_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/")
def root() -> dict:
    """Health check."""
    return {"status": "ok", "message": "PromptArena API"}


app.include_router(auth_router)
app.include_router(game_router)
app.include_router(leaderboard_router)
app.include_router(user_router)

# Static files for uploaded avatars
_static_dir = os.path.join(os.path.dirname(__file__), "..", "static")
if os.path.isdir(_static_dir):
    app.mount("/static", StaticFiles(directory=_static_dir), name="static")


@app.get("/api/health")
def health() -> dict:
    """API health check."""
    return {"status": "healthy"}
