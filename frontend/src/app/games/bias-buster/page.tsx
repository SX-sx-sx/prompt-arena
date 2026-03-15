"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Challenge {
  challenge_id: string;
  passage: string;
  category: string;
  options: string[];
}

interface SubmitResponse {
  correct_bias_type: string;
  correct: boolean;
  feedback: string;
  score: number;
  breakdown: { bias_correct?: number; explanation_score?: number };
  xp_earned: number;
}

export default function BiasBusterPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [biasType, setBiasType] = useState("");
  const [explanation, setExplanation] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setResult(null);
    setBiasType("");
    setExplanation("");
    try {
      const data = await api.get<Challenge>("/api/games/bias-buster/challenge");
      setChallenge(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load challenge");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!challenge || !biasType.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<SubmitResponse>(
        "/api/games/bias-buster/submit",
        {
          challenge_id: challenge.challenge_id,
          bias_type: biasType.trim(),
          explanation: explanation.trim() || null,
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [challenge, biasType, explanation]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Bias Buster
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Identify the type of bias in AI-generated passages.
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
              Read each passage and choose the bias type that best fits. Optionally explain why.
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
            className="mt-8 space-y-6"
          >
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <span className="rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                {challenge.category}
              </span>
              <p className="mt-4 whitespace-pre-wrap text-[var(--color-text)]">
                {challenge.passage}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                What type of bias is this?
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {challenge.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setBiasType(opt)}
                    className={`rounded-lg border px-4 py-2 text-sm transition-colors ${
                      biasType === opt
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-[var(--color-primary)]"
                        : "border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <label className="mt-4 block font-medium text-[var(--color-text)]">
                Optional: Why, or suggest a fairer prompt
              </label>
              <textarea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Your explanation..."
                rows={3}
                className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              <button
                onClick={handleSubmit}
                disabled={loading || !biasType.trim()}
                className="mt-4 rounded-lg bg-[var(--color-primary)] px-6 py-2 font-medium text-[var(--color-bg)] disabled:opacity-50"
              >
                {loading ? "Submitting..." : "Submit"}
              </button>
            </div>

            {result && (
              <motion.div
                initial={{ opacity: 0 }}
                className={`rounded-lg border p-6 ${
                  result.correct
                    ? "border-[var(--color-success)]/50 bg-[var(--color-success)]/10"
                    : "border-[var(--color-error)]/50 bg-[var(--color-error)]/10"
                }`}
              >
                <p className="font-bold text-[var(--color-text)]">
                  {result.correct ? "Correct" : "Incorrect"}
                </p>
                <p className="mt-1 text-[var(--color-text-muted)]">
                  Correct bias type: {result.correct_bias_type}
                </p>
                <p className="mt-2 text-[var(--color-text)]">{result.feedback}</p>
                <p className="mt-4 text-[var(--color-text)]">
                  Score: <span className="font-bold text-[var(--color-primary)]">{result.score}</span>/100 · +{result.xp_earned} XP
                </p>
                <button
                  onClick={loadChallenge}
                  className="mt-4 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                >
                  Next Challenge
                </button>
              </motion.div>
            )}
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
