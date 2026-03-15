"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface Challenge {
  challenge_id: string;
  task: string;
  difficulty: string;
  category: string;
}

interface SubmitResponse {
  ai_response: string;
  score: number;
  time_bonus: number;
  feedback: string;
  xp_earned: number;
}

const TOTAL_SECONDS = 30;

export default function SpeedPromptingPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    setRunning(true);
    setElapsed(0);
    timerRef.current = setInterval(() => {
      setElapsed((e) => {
        if (e + 1 >= TOTAL_SECONDS && timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          setRunning(false);
        }
        return e + 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setResult(null);
    setPrompt("");
    setSubmitted(false);
    setElapsed(0);
    setRunning(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      const data = await api.get<Challenge>("/api/games/speed-prompting/challenge");
      setChallenge(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load challenge");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!challenge || !prompt.trim() || submitted) return;
    setLoading(true);
    setError(null);
    setSubmitted(true);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    try {
      const data = await api.post<SubmitResponse>(
        "/api/games/speed-prompting/submit",
        {
          challenge_id: challenge.challenge_id,
          prompt: prompt.trim(),
          elapsed_seconds: elapsed,
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
      setSubmitted(false);
    } finally {
      setLoading(false);
    }
  }, [challenge, prompt, submitted, elapsed]);

  const handleStart = useCallback(() => {
    startTimer();
  }, [startTimer]);

  const timeLeft = TOTAL_SECONDS - elapsed;
  const expired = !running && challenge && elapsed >= TOTAL_SECONDS && !result;

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Speed Prompting
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Best result in 30 seconds. Write a prompt and submit before time runs out.
            </p>
          </div>
          <Link
            href="/games"
            className="text-sm text-[var(--color-primary)] hover:underline"
          >
            ← Back to Games
          </Link>
        </div>

        {!challenge ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-12 flex flex-col items-center gap-4"
          >
            <button
              onClick={loadChallenge}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start Challenge
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 space-y-6"
          >
            {!result && !expired && (
              <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4">
                <div className="text-center">
                  {!running && elapsed === 0 ? (
                    <button
                      onClick={handleStart}
                      className="rounded-lg bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)]"
                    >
                      Start 30s timer
                    </button>
                  ) : (
                    <span className="font-mono text-3xl text-[var(--color-primary)]">
                      {timeLeft}s
                    </span>
                  )}
                </div>
                <span className="text-[var(--color-text-muted)]">
                  {running ? "Time left" : elapsed === 0 ? "Click Start" : "Time's up"}
                </span>
              </div>
            )}

            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                Task
              </h2>
              <p className="mt-2 text-[var(--color-text)]">{challenge.task}</p>
              <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                {challenge.difficulty}
              </span>
            </div>

            {!result && !expired && (
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Your prompt
                </h2>
                <PromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={handleSubmit}
                  disabled={loading || submitted || (running && timeLeft <= 0)}
                  placeholder="Write a prompt to accomplish the task..."
                />
              </div>
            )}

            {expired && !result && (
              <div className="rounded-lg border border-[var(--color-error)]/50 bg-[var(--color-error)]/10 p-6">
                <p className="font-bold text-[var(--color-text)]">Time's up!</p>
                <p className="mt-1 text-[var(--color-text-muted)]">
                  You didn't submit in time. Try again with a new challenge.
                </p>
                <button
                  onClick={loadChallenge}
                  className="mt-4 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)]"
                >
                  New challenge
                </button>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                    AI response
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap text-[var(--color-text)]">
                    {result.ai_response}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-6">
                  <p className="font-bold text-[var(--color-text)]">
                    Score: {result.score}/100
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                    Time bonus: +{result.time_bonus}
                  </p>
                  <p className="mt-2 text-[var(--color-text)]">{result.feedback}</p>
                  <p className="mt-2 text-[var(--color-primary)]">+{result.xp_earned} XP</p>
                </div>
                <button
                  onClick={loadChallenge}
                  className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                >
                  Play again
                </button>
              </div>
            )}

            {loading && (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
                <p className="text-[var(--color-text-muted)]">Scoring...</p>
              </div>
            )}
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
