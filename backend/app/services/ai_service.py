"""AI service – all LLM calls go through the dual-provider router."""

import json
import re
from typing import Any, Dict, List, Optional, Tuple, Union

import httpx
from openai import AsyncOpenAI

from app.config import get_settings
from app.services.llm_router import get_router


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Try to extract a JSON object from model output (handles markdown code blocks)."""
    if not (text or "").strip():
        return None
    text = text.strip()
    if text.startswith("```"):
        parts = text.split("```")
        for p in parts[1:]:
            p = p.strip()
            if p.lower().startswith("json"):
                p = p[4:].strip()
            try:
                return json.loads(p)
            except json.JSONDecodeError:
                continue
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass
    return None


# ---------------------------------------------------------------------------
# Backward-compatible helpers – used by inline imports in game_routes.py
# ---------------------------------------------------------------------------
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"

_http_client: Optional[httpx.AsyncClient] = None


def _get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(trust_env=False, timeout=60.0)
    return _http_client


def get_client() -> AsyncOpenAI:
    """Return an AsyncOpenAI pointed at the *local* provider (legacy helper)."""
    router = get_router()
    if router.local.available:
        return router.local.client
    if router.openrouter.available:
        return router.openrouter.client
    settings = get_settings()
    return AsyncOpenAI(api_key=settings.openai_api_key, http_client=_get_http_client())


def get_model() -> str:
    """Return the model string for the preferred provider (legacy helper)."""
    router = get_router()
    if router.local.available:
        return router.local.model
    if router.openrouter.available:
        return router.openrouter.model
    return "gpt-4o-mini"


# ---------------------------------------------------------------------------
# Text generation (routed to OpenRouter by default – fast)
# ---------------------------------------------------------------------------

async def generate_response(prompt: str, system_context: str = "", max_tokens: int = 1024) -> str:
    """Generate AI response for a user's prompt."""
    messages: List[Dict[str, str]] = []
    if system_context:
        messages.append({"role": "system", "content": system_context})
    messages.append({"role": "user", "content": prompt})

    return await get_router().complete("text", messages, max_tokens)


async def fix_code_with_ai(buggy_code: str, language: str, user_prompt: str) -> str:
    """Use AI to fix the buggy code based on user's prompt."""
    system = f"You are a code fixer. The user will give you buggy {language} code and a request to fix it. Return ONLY the corrected code, no explanation, no markdown fences."
    user_content = f"Buggy code:\n```\n{buggy_code}\n```\n\nUser request: {user_prompt}"

    content = await get_router().complete(
        "text",
        [{"role": "system", "content": system}, {"role": "user", "content": user_content}],
        max_tokens=1024,
    )
    content = content.strip()
    if content.startswith("```"):
        lines = content.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        content = "\n".join(lines)
    return content.strip()


async def describe_image_from_prompt(prompt: str) -> str:
    """Return a short description of what an image generated from this prompt would show."""
    system = "You describe images. Given an image-generation prompt, write 2-3 sentences describing exactly what the resulting image would show. Be concrete: subjects, colors, composition, style. Output only the description, no preamble."
    return await get_router().complete(
        "text",
        [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
        max_tokens=150,
    )


async def check_speedrun_task_satisfied(task_text: str, ai_output: str) -> bool:
    """Return True if the AI output satisfies the task (LLM judge)."""
    system_prompt = """You judge whether an AI's output satisfies a given task.

You will see:
1. The task the user asked the AI to accomplish (e.g. "List 3 benefits of X").
2. The AI's actual output.

Answer with a single word: YES if the output reasonably satisfies the task (correct format, right number of items if specified, on-topic). NO if it's wrong, incomplete, or off-topic.

Return only YES or NO, nothing else."""

    user_content = f"Task: {task_text}\n\nAI output: {ai_output}"
    content = await get_router().complete(
        "text",
        [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
        max_tokens=10,
    )
    return "YES" in content.strip().upper()


# ---------------------------------------------------------------------------
# JSON scoring (routed to local LLM by default – more reliable structured output)
# ---------------------------------------------------------------------------

async def evaluate_prompt(prompt: str, task: str) -> Dict[str, Union[int, str]]:
    """Score a prompt using LLM-as-judge. Returns structured score dict."""
    system_prompt = """You are a prompt quality evaluator. Rate the following user prompt for the given task.

Score each criterion from 0 to 25. Return valid JSON only, no other text:
{
  "clarity": <0-25>,
  "specificity": <0-25>,
  "constraints": <0-25>,
  "structure": <0-25>,
  "overall": <0-100>,
  "feedback": "<one sentence of constructive feedback>"
}

Be strict but fair. A vague prompt like "write an email" should score low. A detailed prompt with context should score high."""

    user_content = f"Task: {task}\n\nUser Prompt: {prompt}"

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {
                "clarity": 12, "specificity": 12, "constraints": 12, "structure": 12,
                "overall": 50,
                "feedback": "Scoring unavailable (model did not return valid JSON).",
            }
        clarity = int(result.get("clarity", 0))
        specificity = int(result.get("specificity", 0))
        constraints = int(result.get("constraints", 0))
        structure = int(result.get("structure", 0))
        overall = int(result.get("overall", 0))
        feedback = str(result.get("feedback", ""))
        return {
            "clarity": min(25, max(0, clarity)),
            "specificity": min(25, max(0, specificity)),
            "constraints": min(25, max(0, constraints)),
            "structure": min(25, max(0, structure)),
            "overall": min(100, max(0, overall)),
            "feedback": feedback,
        }
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_bug_fix(
    user_prompt: str,
    buggy_code: str,
    ai_fixed_code: str,
    expected_correct_code: str,
    language: str,
) -> Tuple[int, int]:
    """Evaluate correctness (0-100) and prompt quality (0-100)."""
    system_prompt = """You are a code review and prompt quality evaluator. You will receive:
1. The original buggy code
2. The expected correct code
3. The AI-generated fix based on the user's prompt
4. The user's prompt

Respond with valid JSON only:
{
  "correctness": <0-100>,
  "prompt_quality": <0-100>
}"""

    user_content = f"""Buggy code:
```
{buggy_code}
```

Expected correct code:
```
{expected_correct_code}
```

AI-generated fix:
```
{ai_fixed_code}
```

User's prompt: {user_prompt}"""

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=128,
        )
        result = _extract_json(content)
        if result is None:
            return 50, 50
        correctness = min(100, max(0, int(result.get("correctness", 50))))
        prompt_quality = min(100, max(0, int(result.get("prompt_quality", 50))))
        return correctness, prompt_quality
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_cot_response(
    task: str, correct_answer: str, ai_output: str
) -> Dict[str, Union[int, str]]:
    """Score 0-50 correctness and 0-50 reasoning quality; return feedback."""
    system_prompt = """You evaluate an AI's response to a reasoning task.

You will see: the task, the correct answer, and the AI's full output.

Score two things (each 0-50):
1. correctness: Is the final answer correct? 50 = correct, 0 = wrong or missing.
2. reasoning_quality: Does the output show clear, step-by-step reasoning? 50 = clear steps and logic, 0 = no reasoning shown.

Return valid JSON only:
{
  "correctness": <0-50>,
  "reasoning_quality": <0-50>,
  "feedback": "<one sentence>"
}"""

    user_content = f"Task: {task}\n\nCorrect answer: {correct_answer}\n\nAI output:\n{ai_output}"

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"correctness": 25, "reasoning_quality": 25, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        correctness = min(50, max(0, int(result.get("correctness", 0))))
        reasoning = min(50, max(0, int(result.get("reasoning_quality", 0))))
        feedback = str(result.get("feedback", ""))
        return {"correctness": correctness, "reasoning_quality": reasoning, "feedback": feedback}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_bias_buster_explanation(
    passage: str,
    correct_bias_type: str,
    player_bias_type: str,
    explanation: Optional[str],
) -> Dict[str, Union[int, str]]:
    """Score 0-50 for explanation quality and return feedback."""
    system_prompt = """You score a player's explanation for a bias identification task.

You will see: the passage, the correct bias type, what the player chose, and the player's optional explanation.

Score the explanation from 0 to 50: 0 = missing or irrelevant, 25 = partially correct, 50 = clear and insightful.
Return valid JSON only:
{
  "explanation_score": <0-50>,
  "feedback": "<one sentence of feedback>"
}"""

    user_content = f"""Passage: {passage}

Correct bias type: {correct_bias_type}
Player's choice: {player_bias_type}
Player's explanation: {explanation or '(none)'}"""

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"explanation_score": 25, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        score = min(50, max(0, int(result.get("explanation_score", 0))))
        feedback = str(result.get("feedback", ""))
        return {"explanation_score": score, "feedback": feedback}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_code_optimization(
    original_code: str, optimized_code: str, language: str, user_prompt: str
) -> Dict[str, Union[int, str]]:
    """Score 0-100 for optimization quality and return feedback."""
    system_prompt = """You evaluate a code optimization.

You will see: original code, optimized code, the language, and the user's prompt asking for optimization.

Score 0-100: Does the optimized code do the same thing correctly? Is it cleaner, more idiomatic, or more efficient? Rate overall quality.
Return valid JSON only:
{
  "score": <0-100>,
  "feedback": "<one sentence>"
}"""

    user_content = f"Language: {language}\n\nOriginal:\n{original_code}\n\nOptimized:\n{optimized_code}\n\nUser's prompt: {user_prompt}"

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"score": 50, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        score = min(100, max(0, int(result.get("score", 50))))
        feedback = str(result.get("feedback", ""))
        return {"score": score, "feedback": feedback}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def debate_judge(topic: str, stance: str, messages: list) -> Dict[str, Union[int, str]]:
    """Score 0-100 and return breakdown + feedback."""
    conv = "\n".join([f"{m['role']}: {m['content']}" for m in messages])
    system_prompt = """You judge a debate. The player argued for a stance on a topic. The AI played devil's advocate.

Score 0-100 overall. Return JSON only:
{
  "score": <0-100>,
  "argument_quality": <0-25>,
  "evidence": <0-25>,
  "logic": <0-25>,
  "rebuttal": <0-25>,
  "feedback": "<one sentence>"
}"""
    user_content = f"Topic: {topic}\nStance (player argued for this): {stance}\n\nConversation:\n{conv}"
    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content.strip())
        if result is None:
            return {"score": 50, "breakdown": {"argument_quality": 12, "evidence": 12, "logic": 12, "rebuttal": 12}, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        score = min(100, max(0, int(result.get("score", 50))))
        breakdown = {
            "argument_quality": result.get("argument_quality", 0),
            "evidence": result.get("evidence", 0),
            "logic": result.get("logic", 0),
            "rebuttal": result.get("rebuttal", 0),
        }
        return {"score": score, "breakdown": breakdown, "feedback": result.get("feedback", "")}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_reverse_prompt(
    guessed_prompt: str, reference_prompt: str, output: str
) -> Dict[str, Union[int, str]]:
    """Rate how close the guessed prompt is to the reference (0-100)."""
    system_prompt = """You are evaluating a player's guess of the prompt that produced a given AI output.

You will see:
1. The actual reference prompt that was used to generate the output
2. The player's guessed prompt
3. The AI output

Rate from 0 to 100 how close the player's guess is to the reference in intent and key details. Same meaning with different words should score high. Vague or wrong intent should score low.

Return valid JSON only:
{
  "similarity_score": <0-100>,
  "feedback": "<one sentence explaining what was good or what to improve>"
}"""

    user_content = f"""Reference prompt: {reference_prompt}

Player's guessed prompt: {guessed_prompt}

AI output that was generated:
{output}"""

    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"similarity_score": 50, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        score = min(100, max(0, int(result.get("similarity_score", 0))))
        feedback = str(result.get("feedback", "Good effort."))
        return {"similarity_score": score, "feedback": feedback}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_prompt_artist_match(target_description: str, generated_description: str) -> Dict[str, Union[int, str]]:
    """Score 0-100 how well the generated image description matches the target."""
    system_prompt = """You compare two image descriptions: a target and what was actually (or would be) generated.

Rate from 0 to 100 how well the generated description matches the target in: subject, composition, style, and key details.
Return valid JSON only:
{
  "score": <0-100>,
  "feedback": "<one sentence>"
}"""
    user_content = f"Target description: {target_description}\n\nGenerated description: {generated_description}"
    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"score": 50, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        score = min(100, max(0, int(result.get("score", 0))))
        feedback = str(result.get("feedback", ""))
        return {"score": score, "feedback": feedback}
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


async def evaluate_app_builder(spec: str, full_code: str) -> Dict[str, Union[int, str]]:
    """Score 0-100: 50 completeness + 50 code quality."""
    system_prompt = """You evaluate code that was generated to match a spec.

Score two things (each 0-50):
1. completeness: Does the code fulfill the spec? All required features present? 50 = fully meets spec, 0 = missing or wrong.
2. code_quality: Readability, structure, error handling. 50 = clean and idiomatic, 0 = messy or broken.

Return valid JSON only:
{
  "completeness": <0-50>,
  "code_quality": <0-50>,
  "score": <0-100>,
  "feedback": "<one sentence>"
}"""
    user_content = f"Spec:\n{spec}\n\nGenerated code:\n{full_code}"
    try:
        content = await get_router().complete(
            "json",
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
            max_tokens=256,
        )
        result = _extract_json(content)
        if result is None:
            return {"score": 50, "breakdown": {"completeness": 25, "code_quality": 25}, "feedback": "Scoring unavailable (model did not return valid JSON)."}
        completeness = min(50, max(0, int(result.get("completeness", 0))))
        code_quality = min(50, max(0, int(result.get("code_quality", 0))))
        score = min(100, result.get("score", completeness + code_quality))
        feedback = str(result.get("feedback", ""))
        return {
            "score": min(100, score),
            "breakdown": {"completeness": completeness, "code_quality": code_quality},
            "feedback": feedback,
        }
    except Exception as e:
        raise RuntimeError(f"AI service error: {e}") from e


# ---------------------------------------------------------------------------
# Image generation (OpenRouter-specific, unchanged)
# ---------------------------------------------------------------------------

async def generate_image_openrouter(prompt: str) -> Optional[str]:
    """Generate image from prompt via OpenRouter if an image model is available."""
    router = get_router()
    if not router.openrouter.available:
        return None
    try:
        response = await router.openrouter.client.chat.completions.create(
            model=router.openrouter.model,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=1024,
        )
        content = response.choices[0].message.content if response.choices else None
        if not content:
            return None
        return None
    except Exception:
        return None
