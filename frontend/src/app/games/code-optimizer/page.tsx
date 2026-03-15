"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface Challenge {
  challenge_id: string;
  language: string;
  code: string;
  hint: string | null;
  difficulty: string;
}

interface SubmitResponse {
  optimized_code: string;
  score: number;
  breakdown: { quality?: number };
  feedback: string;
  xp_earned: number;
}

export default function CodeOptimizerPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async (difficulty = "medium") => {
    setError(null);
    setResult(null);
    setPrompt("");
    try {
      const data = await api.get<Challenge>(
        `/api/games/code-optimizer/challenge?difficulty=${difficulty}`
      );
      setChallenge(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load challenge");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!challenge || !prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<SubmitResponse>(
        "/api/games/code-optimizer/submit",
        {
          challenge_id: challenge.challenge_id,
          prompt: prompt.trim(),
          elapsed_seconds: 0,
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [challenge, prompt]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              AI Code Optimizer
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Prompt the AI to optimize the code—cleaner, more idiomatic, or more efficient.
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
            <p className="text-[var(--color-text-muted)]">Choose difficulty:</p>
            <div className="flex gap-4">
              {(["easy", "medium", "hard"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => loadChallenge(d)}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-2 capitalize text-[var(--color-text)] hover:border-[var(--color-primary)]"
                >
                  {d}
                </button>
              ))}
            </div>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 grid gap-8 lg:grid-cols-2"
          >
            <div className="space-y-6">
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                  Code to optimize ({challenge.language})
                </h2>
                <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-bg)] p-4 text-sm text-[var(--color-text)]">
                  <code>{challenge.code}</code>
                </pre>
                {challenge.hint && (
                  <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                    Hint: {challenge.hint}
                  </p>
                )}
                <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                  {challenge.difficulty}
                </span>
              </div>
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Your optimization prompt
                </h2>
                <PromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={handleSubmit}
                  disabled={loading}
                  placeholder="E.g. Make this more idiomatic and concise..."
                />
              </div>
            </div>
            <div className="space-y-6">
              {result && (
                <>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                    <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                      Optimized code
                    </h2>
                    <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-bg)] p-4 text-sm text-[var(--color-text)]">
                      <code>{result.optimized_code}</code>
                    </pre>
                  </div>
                  <div className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-6">
                    <p className="font-bold text-[var(--color-text)]">
                      Score: {result.score}/100
                    </p>
                    <p className="mt-2 text-[var(--color-text)]">{result.feedback}</p>
                    <p className="mt-2 text-[var(--color-primary)]">+{result.xp_earned} XP</p>
                  </div>
                  <button
                    onClick={() => loadChallenge(challenge.difficulty)}
                    className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                  >
                    Next challenge
                  </button>
                </>
              )}
              {loading && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                  <p className="text-[var(--color-text-muted)]">Optimizing...</p>
                </div>
              )}
              {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
