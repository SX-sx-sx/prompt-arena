"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface Challenge {
  challenge_id: string;
  target_description: string;
  target_image_url: string | null;
  difficulty: string;
}

interface SubmitResponse {
  generated_image_url: string | null;
  generated_description: string | null;
  score: number;
  feedback: string;
  xp_earned: number;
}

export default function PromptArtistPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setResult(null);
    setPrompt("");
    try {
      const data = await api.get<Challenge>("/api/games/prompt-artist/challenge");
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
        "/api/games/prompt-artist/submit",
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
              Prompt Artist
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Write an image prompt that matches the target. Score is based on how close your prompt would get.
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
              Get a target (description or image) and write a prompt that would generate something like it.
            </p>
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
            className="mt-8 grid gap-8 lg:grid-cols-2"
          >
            <div className="space-y-6">
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                  Target
                </h2>
                {challenge.target_image_url ? (
                  <img
                    src={challenge.target_image_url}
                    alt="Target"
                    className="mt-2 max-h-64 w-full rounded object-contain"
                  />
                ) : null}
                <p className="mt-2 text-[var(--color-text)]">
                  {challenge.target_description}
                </p>
                <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                  {challenge.difficulty}
                </span>
              </div>
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Your image prompt
                </h2>
                <PromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={handleSubmit}
                  disabled={loading}
                  placeholder="Describe the image you would generate to match the target..."
                />
              </div>
            </div>
            <div className="space-y-6">
              {result && (
                <>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                    <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                      Result
                    </h2>
                    {result.generated_image_url ? (
                      <img
                        src={result.generated_image_url}
                        alt="Generated"
                        className="mt-2 max-h-64 w-full rounded object-contain"
                      />
                    ) : null}
                    {result.generated_description && (
                      <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                        AI interpretation of your prompt:
                      </p>
                    )}
                    {result.generated_description && (
                      <p className="mt-1 text-[var(--color-text)]">
                        {result.generated_description}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-6">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--color-text-muted)]">Match score</span>
                      <span className="font-bold text-[var(--color-primary)]">{result.score}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full rounded-full bg-[var(--color-border)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${result.score}%` }}
                        transition={{ duration: 0.5 }}
                        className="h-full rounded-full bg-[var(--color-primary)]"
                      />
                    </div>
                    <p className="mt-2 text-[var(--color-text)]">{result.feedback}</p>
                    <p className="mt-2 text-[var(--color-primary)]">+{result.xp_earned} XP</p>
                  </div>
                  <button
                    onClick={loadChallenge}
                    className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                  >
                    Next Challenge
                  </button>
                </>
              )}
              {loading && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                  <p className="text-[var(--color-text-muted)]">
                    Generating and scoring...
                  </p>
                </div>
              )}
              {error && !loading && (
                <p className="text-[var(--color-error)]">{error}</p>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
