"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface Challenge {
  challenge_id: string;
  output: string;
  category: string;
}

interface SubmitResponse {
  reference_prompt: string;
  similarity_score: number;
  feedback: string;
  score: number;
  xp_earned: number;
}

export default function ReversePromptPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [guessedPrompt, setGuessedPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setResult(null);
    setGuessedPrompt("");
    try {
      const data = await api.get<Challenge>("/api/games/reverse-prompt/challenge");
      setChallenge(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load challenge");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!challenge || !guessedPrompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<SubmitResponse>(
        "/api/games/reverse-prompt/submit",
        {
          challenge_id: challenge.challenge_id,
          guessed_prompt: guessedPrompt.trim(),
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [challenge, guessedPrompt]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Reverse Prompt
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              See an AI output and guess the prompt that produced it.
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
              Get a random AI output and try to guess the original prompt.
            </p>
            <button
              onClick={loadChallenge}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start Challenge
            </button>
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
                  AI Output
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-[var(--color-text)]">
                  {challenge.output}
                </p>
                <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                  {challenge.category}
                </span>
              </div>
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Your guessed prompt
                </h2>
                <PromptBox
                  value={guessedPrompt}
                  onChange={setGuessedPrompt}
                  onSubmit={handleSubmit}
                  disabled={loading}
                  placeholder="What prompt might have produced this output?"
                />
              </div>
            </div>
            <div className="space-y-6">
              {result && (
                <>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
                    <div>
                      <h3 className="font-heading text-sm font-bold text-[var(--color-text-muted)] uppercase tracking-wide">Your guess</h3>
                      <p className="mt-1 whitespace-pre-wrap text-[var(--color-text)]">{guessedPrompt}</p>
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-[var(--color-text-muted)] uppercase tracking-wide">Reference prompt</h3>
                      <p className="mt-1 whitespace-pre-wrap text-[var(--color-text)]">{result.reference_prompt}</p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[var(--color-text-muted)]">Similarity</span>
                        <span className="font-bold text-[var(--color-primary)]">{result.similarity_score}%</span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-[var(--color-border)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${result.similarity_score}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full rounded-full bg-[var(--color-primary)]"
                        />
                      </div>
                    </div>
                    <p className="text-[var(--color-text-muted)]">{result.feedback}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-4">
                    <p className="text-[var(--color-text)]">
                      <span className="font-bold">+{result.xp_earned} XP</span> earned
                    </p>
                  </div>
                </>
              )}
              {loading && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                  <p className="text-[var(--color-text-muted)]">
                    Evaluating your guess...
                  </p>
                </div>
              )}
              {error && !loading && (
                <p className="text-[var(--color-error)]">{error}</p>
              )}
              {result && !loading && (
                <button
                  onClick={loadChallenge}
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
