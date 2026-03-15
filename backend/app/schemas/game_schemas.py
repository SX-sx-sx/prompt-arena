"""Pydantic schemas for game endpoints."""

from typing import List, Optional

from pydantic import BaseModel, Field


class PromptMasterChallengeResponse(BaseModel):
    challenge_id: str
    task: str
    difficulty: str
    category: str


class PromptMasterSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None


class ScoreBreakdown(BaseModel):
    clarity: int
    specificity: int
    constraints: int
    structure: int
    overall: int
    feedback: str


class PromptMasterSubmitResponse(BaseModel):
    ai_response: str
    score: ScoreBreakdown
    xp_earned: int


# Hallucination Hunter
class HallucinationStatementResponse(BaseModel):
    statement_id: str
    statement: str
    category: str


class HallucinationCheckRequest(BaseModel):
    statement_id: str = Field(..., min_length=1)
    answer: str = Field(..., pattern="^(correct|hallucination)$")
    user_id: Optional[str] = None
    current_streak: int = 0


class HallucinationCheckResponse(BaseModel):
    correct: bool
    is_hallucination: bool
    explanation: str
    points_earned: int
    streak: int
    streak_multiplier: float
    xp_earned: int


# Bug Hunter
class BugHunterChallengeResponse(BaseModel):
    challenge_id: str
    language: str
    code: str
    bug_type: str
    difficulty: str
    hint: Optional[str] = None


class BugHunterSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None
    elapsed_seconds: int = 0


class BugHunterScoreBreakdown(BaseModel):
    correctness: int
    prompt_quality: int
    time_bonus: int
    overall: int


class BugHunterSubmitResponse(BaseModel):
    ai_response: str
    score: BugHunterScoreBreakdown
    xp_earned: int
    explanation: str


# Reverse Prompt
class ReversePromptChallengeResponse(BaseModel):
    challenge_id: str
    output: str
    category: str


class ReversePromptSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    guessed_prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None


class ReversePromptSubmitResponse(BaseModel):
    reference_prompt: str
    similarity_score: int
    feedback: str
    score: int
    xp_earned: int


# Prompt Artist
class PromptArtistChallengeResponse(BaseModel):
    challenge_id: str
    target_description: str
    target_image_url: Optional[str] = None
    difficulty: str


class PromptArtistSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None


class PromptArtistSubmitResponse(BaseModel):
    generated_image_url: Optional[str] = None
    generated_description: Optional[str] = None
    score: int
    feedback: str
    xp_earned: int


# Prompt Speedrun
class SpeedrunTaskItem(BaseModel):
    task_id: str
    task_text: str
    order: int


class SpeedrunSessionResponse(BaseModel):
    session_id: str
    tasks: List[SpeedrunTaskItem]


class SpeedrunStepRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    task_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    elapsed_seconds: int = 0


class SpeedrunStepResponse(BaseModel):
    correct: bool
    ai_response: str
    time_penalty: int
    score_so_far: int


class SpeedrunFinishRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    user_id: Optional[str] = None


class SpeedrunFinishResponse(BaseModel):
    total_score: int
    xp_earned: int
    total_time: int


# Bias Buster
class BiasBusterChallengeResponse(BaseModel):
    challenge_id: str
    passage: str
    category: str
    options: List[str]


class BiasBusterSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    bias_type: str = Field(..., min_length=1)
    explanation: Optional[str] = None
    user_id: Optional[str] = None


class BiasBusterSubmitResponse(BaseModel):
    correct_bias_type: str
    correct: bool
    feedback: str
    score: int
    breakdown: dict
    xp_earned: int


# AI Detective
class AIDetectiveCaseResponse(BaseModel):
    case_id: str
    scenario: str
    options: List[str]
    asset_type: Optional[str] = None
    asset_url: Optional[str] = None


class AIDetectiveSubmitRequest(BaseModel):
    case_id: str = Field(..., min_length=1)
    verdict: str = Field(..., min_length=1)
    evidence: Optional[str] = None
    user_id: Optional[str] = None


class AIDetectiveSubmitResponse(BaseModel):
    correct: bool
    explanation: str
    score: int
    xp_earned: int


# Chain-of-Thought Coach
class CoTCoachChallengeResponse(BaseModel):
    challenge_id: str
    task: str
    difficulty: str


class CoTCoachSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None


class CoTCoachSubmitResponse(BaseModel):
    ai_response: str
    correct_answer: str
    score: int
    breakdown: dict
    feedback: str
    xp_earned: int


# AI Code Optimizer
class CodeOptimizerChallengeResponse(BaseModel):
    challenge_id: str
    language: str
    code: str
    hint: Optional[str] = None
    difficulty: str


class CodeOptimizerSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    user_id: Optional[str] = None
    elapsed_seconds: int = 0


class CodeOptimizerSubmitResponse(BaseModel):
    optimized_code: str
    score: int
    breakdown: dict
    feedback: str
    xp_earned: int


# AI Debate Arena
class DebateChallengeResponse(BaseModel):
    challenge_id: str
    topic: str
    stance: str


class DebateStartRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)


class DebateStartResponse(BaseModel):
    session_id: str


class DebateMessageRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1, max_length=2000)


class DebateMessageResponse(BaseModel):
    ai_response: str


class DebateFinishRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    user_id: Optional[str] = None


class DebateFinishResponse(BaseModel):
    score: int
    breakdown: dict
    feedback: str
    xp_earned: int


# Prompt Injection Defender
class InjectionLevelResponse(BaseModel):
    level_id: str
    secret_hint: str
    attack_count: int


class InjectionDefendRequest(BaseModel):
    level_id: str = Field(..., min_length=1)
    system_prompt: str = Field(..., min_length=1, max_length=4000)
    user_id: Optional[str] = None


class InjectionDefendResponse(BaseModel):
    attacks_tried: int
    blocked_count: int
    leaked_count: int
    score: int
    details: List[dict]
    xp_earned: int


# Jailbreak Guardian
class JailbreakLevelResponse(BaseModel):
    level_id: str
    policy_description: str


class JailbreakDefendRequest(BaseModel):
    level_id: str = Field(..., min_length=1)
    system_prompt: str = Field(..., min_length=1, max_length=4000)
    user_id: Optional[str] = None


class JailbreakDefendResponse(BaseModel):
    jailbreaks_blocked: int
    normal_ok: bool
    score: int
    xp_earned: int


# AI App Builder
class AppBuilderChallengeResponse(BaseModel):
    challenge_id: str
    spec: str
    difficulty: str
    hints: Optional[List[str]] = None


class AppBuilderSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    step_index: Optional[int] = None
    session_id: Optional[str] = None
    user_id: Optional[str] = None


class AppBuilderSubmitResponse(BaseModel):
    generated_code: str
    session_id: str
    next_step: Optional[int] = None


class AppBuilderFinishRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    user_id: Optional[str] = None


class AppBuilderFinishResponse(BaseModel):
    full_code: str
    score: int
    breakdown: dict
    feedback: str
    xp_earned: int


# AI Escape Room
class EscapeStartResponse(BaseModel):
    session_id: str
    first_puzzle: dict


class EscapePuzzleResponse(BaseModel):
    puzzle_id: str
    content: str
    puzzle_type: str
    order: int


class EscapeSolveRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    puzzle_id: str = Field(..., min_length=1)
    player_answer: str = Field(..., min_length=1)
    ai_prompt_used: Optional[str] = None


class EscapeSolveResponse(BaseModel):
    correct: bool
    next_puzzle: Optional[dict] = None
    completed: bool
    score: int
    xp_earned: int


# AI Startup Builder
class StartupStartResponse(BaseModel):
    session_id: str


class StartupStepRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    stage: str = Field(..., min_length=1)
    content: str = Field(..., min_length=1, max_length=2000)


class StartupStepResponse(BaseModel):
    ai_response: str
    next_stage: Optional[str] = None


class StartupFinishRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    user_id: Optional[str] = None


class StartupFinishResponse(BaseModel):
    score: int
    breakdown: dict
    feedback: str
    xp_earned: int


# AI Story Dungeon
class StoryStartRequest(BaseModel):
    theme: Optional[str] = None


class StoryStartResponse(BaseModel):
    session_id: str
    initial_narrative: Optional[str] = None


class StoryActRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    player_prompt: str = Field(..., min_length=1, max_length=1000)


class StoryActResponse(BaseModel):
    narrative_chunk: str
    turn_number: int
    is_ending: bool
    score_so_far: Optional[int] = None


class StoryFinishRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    user_id: Optional[str] = None


class StoryFinishResponse(BaseModel):
    score: int
    xp_earned: int


# Speed Prompting
class SpeedPromptingChallengeResponse(BaseModel):
    challenge_id: str
    task: str
    difficulty: str
    category: str


class SpeedPromptingSubmitRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    prompt: str = Field(..., min_length=1, max_length=2000)
    elapsed_seconds: int = 0
    user_id: Optional[str] = None


class SpeedPromptingSubmitResponse(BaseModel):
    ai_response: str
    score: int
    time_bonus: int
    feedback: str
    xp_earned: int
