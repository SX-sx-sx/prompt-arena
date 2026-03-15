"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings."""

    openai_api_key: str = ""
    openrouter_api_key: str = ""
    # Local LLM (e.g. Ollama): base URL and model name. When set, used for all AI calls (no API key cost).
    local_llm_base_url: str = ""
    local_llm_model: str = "llama3.2:3b"
    supabase_url: str = ""
    supabase_service_key: str = ""
    database_url: str = ""
    cors_origins: str = "http://localhost:3000"
    # For local auth (no Supabase): JWT signing secret. Set LOCAL_AUTH_SECRET in .env.
    local_auth_secret: str = "change-me-in-production"

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()
