"""Dual-provider LLM routing engine with adaptive failover."""

import logging
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx
from openai import AsyncOpenAI

from app.config import get_settings

logger = logging.getLogger(__name__)

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
LATENCY_THRESHOLD = 45.0  # seconds
ERROR_RATE_THRESHOLD = 0.5
HISTORY_SIZE = 20

_http_client: Optional[httpx.AsyncClient] = None


def _get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(trust_env=False, timeout=120.0)
    return _http_client


@dataclass
class LLMProvider:
    name: str
    client: Optional[AsyncOpenAI]
    model: str
    available: bool


class ResponseTimeTracker:
    """Rolling window of (duration, success) tuples per (provider, task_type)."""

    def __init__(self, window: int = HISTORY_SIZE) -> None:
        self._window = window
        self._data: Dict[str, deque] = {}

    def _key(self, provider: str, task_type: str) -> str:
        return f"{provider}:{task_type}"

    def record(self, provider: str, task_type: str, duration: float, success: bool) -> None:
        k = self._key(provider, task_type)
        if k not in self._data:
            self._data[k] = deque(maxlen=self._window)
        self._data[k].append((duration, success))
        tag = "OK" if success else "FAIL"
        logger.info("llm_router | %s | %s | %.1fs | %s", provider, task_type, duration, tag)

    def avg_latency(self, provider: str, task_type: str) -> float:
        entries = self._data.get(self._key(provider, task_type))
        if not entries:
            return 0.0
        return sum(d for d, _ in entries) / len(entries)

    def error_rate(self, provider: str, task_type: str) -> float:
        entries = self._data.get(self._key(provider, task_type))
        if not entries:
            return 0.0
        return sum(1 for _, ok in entries if not ok) / len(entries)

    def stats(self) -> Dict[str, Any]:
        out: Dict[str, Any] = {}
        for k, dq in self._data.items():
            provider, task_type = k.split(":", 1)
            out[k] = {
                "avg_latency": round(self.avg_latency(provider, task_type), 2),
                "error_rate": round(self.error_rate(provider, task_type), 3),
                "samples": len(dq),
            }
        return out


class LLMRouter:
    """Picks the best provider per task type, with automatic failover."""

    def __init__(self) -> None:
        settings = get_settings()
        http = _get_http_client()

        or_key = (settings.openrouter_api_key or "").strip()
        local_url = (settings.local_llm_base_url or "").strip()
        local_model = (settings.local_llm_model or "llama3.2:3b").strip() or "llama3.2:3b"

        self.openrouter = LLMProvider(
            name="openrouter",
            client=AsyncOpenAI(base_url=OPENROUTER_BASE_URL, api_key=or_key, http_client=http) if or_key else None,
            model="openrouter/free",
            available=bool(or_key),
        )
        self.local = LLMProvider(
            name="local",
            client=AsyncOpenAI(base_url=local_url.rstrip("/"), api_key="ollama", http_client=http) if local_url else None,
            model=local_model,
            available=bool(local_url),
        )
        self.tracker = ResponseTimeTracker()

        avail = [p.name for p in (self.openrouter, self.local) if p.available]
        logger.info("LLMRouter initialised – available providers: %s", avail)

    def get_provider(self, task_type: str) -> LLMProvider:
        primary = self.openrouter if task_type == "text" else self.local
        fallback = self.local if task_type == "text" else self.openrouter

        if not primary.available:
            return fallback

        avg = self.tracker.avg_latency(primary.name, task_type)
        err = self.tracker.error_rate(primary.name, task_type)

        if (avg > LATENCY_THRESHOLD or err > ERROR_RATE_THRESHOLD) and fallback.available:
            logger.info(
                "llm_router | switching %s from %s to %s (avg=%.1fs, err=%.2f)",
                task_type, primary.name, fallback.name, avg, err,
            )
            return fallback

        return primary

    def get_fallback(self, task_type: str) -> Optional[LLMProvider]:
        other = self.local if task_type == "text" else self.openrouter
        return other if other.available else None

    async def complete(
        self,
        task_type: str,
        messages: List[Dict[str, str]],
        max_tokens: int = 1024,
    ) -> str:
        provider = self.get_provider(task_type)
        t0 = time.monotonic()
        try:
            result = await provider.client.chat.completions.create(
                model=provider.model,
                messages=messages,
                max_tokens=max_tokens,
            )
            content = result.choices[0].message.content or ""
            self.tracker.record(provider.name, task_type, time.monotonic() - t0, True)
            return content
        except Exception as primary_err:
            self.tracker.record(provider.name, task_type, time.monotonic() - t0, False)
            logger.warning("llm_router | primary %s failed: %s", provider.name, primary_err)
            fb = self.get_fallback(task_type)
            if fb and fb.available and fb.name != provider.name:
                t1 = time.monotonic()
                try:
                    result = await fb.client.chat.completions.create(
                        model=fb.model,
                        messages=messages,
                        max_tokens=max_tokens,
                    )
                    content = result.choices[0].message.content or ""
                    self.tracker.record(fb.name, task_type, time.monotonic() - t1, True)
                    logger.info("llm_router | fallback %s succeeded", fb.name)
                    return content
                except Exception as fb_err:
                    self.tracker.record(fb.name, task_type, time.monotonic() - t1, False)
                    raise RuntimeError(f"Both providers failed: {fb_err}") from fb_err
            raise RuntimeError(f"AI service error: {primary_err}") from primary_err


_router: Optional[LLMRouter] = None


def get_router() -> LLMRouter:
    global _router
    if _router is None:
        _router = LLMRouter()
    return _router
