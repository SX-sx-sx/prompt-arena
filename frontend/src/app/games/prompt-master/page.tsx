"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";
import { ScorePanel } from "@/components/games/ScorePanel";

interface Challenge {
  challenge_id: string;
  task: string;
  difficulty: string;
  category: string;
}

interface SubmitResponse {
  ai_response: string;
  score: {
    clarity: number;
    specificity: number;
    constraints: number;
    structure: number;
    overall: number;
    feedback: string;
  };
  xp_earned: number;
}

export default function PromptMasterPage() {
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
        `/api/games/prompt-master/challenge?difficulty=${difficulty}`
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
        "/api/games/prompt-master/submit",
        {
          challenge_id: challenge.challenge_id,
          prompt: prompt.trim(),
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
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Prompt Master
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Improve your prompts to get better AI output.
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
            <p className="text-[var(--color-text-muted)]">
              Choose a difficulty to start:
            </p>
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
            {error && (
              <p className="text-[var(--color-error)]">{error}</p>
            )}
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
                  Task
                </h2>
                <p className="mt-2 text-[var(--color-text)]">{challenge.task}</p>
                <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                  {challenge.difficulty}
                </span>
              </div>
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Your Prompt
                </h2>
                <PromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={handleSubmit}
                  disabled={loading}
                />
              </div>
            </div>
            <div className="space-y-6">
              {result && (
                <>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                    <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                      AI Response
                    </h2>
                    <p className="mt-2 whitespace-pre-wrap text-[var(--color-text)]">
                      {result.ai_response}
                    </p>
                  </div>
                  <ScorePanel score={result.score} xpEarned={result.xp_earned} />
                </>
              )}
              {loading && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                  <p className="text-[var(--color-text-muted)]">
                    Evaluating your prompt...
                  </p>
                </div>
              )}
              {error && !loading && (
                <p className="text-[var(--color-error)]">{error}</p>
              )}
              {result && !loading && (
                <button
                  onClick={() => loadChallenge(challenge.difficulty)}
                  className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                >
                  Next Challenge
                </button>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
