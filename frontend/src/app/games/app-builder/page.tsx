"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface Challenge {
  challenge_id: string;
  spec: string;
  difficulty: string;
  hints: string[] | null;
}

interface SubmitResponse {
  generated_code: string;
  session_id: string;
  next_step: number | null;
}

interface FinishResponse {
  full_code: string;
  score: number;
  breakdown: Record<string, number>;
  feedback: string;
  xp_earned: number;
}

export default function AppBuilderPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [codeParts, setCodeParts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [finishResult, setFinishResult] = useState<FinishResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setFinishResult(null);
    setSessionId(null);
    setCodeParts([]);
    setPrompt("");
    try {
      const data = await api.get<Challenge>("/api/games/app-builder/challenge");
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
      const data = await api.post<SubmitResponse>("/api/games/app-builder/submit", {
        challenge_id: challenge.challenge_id,
        prompt: prompt.trim(),
        step_index: codeParts.length,
        session_id: sessionId,
      });
      setSessionId(data.session_id);
      setCodeParts((prev) => [...prev, data.generated_code]);
      setPrompt("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [challenge, prompt, sessionId, codeParts.length]);

  const handleFinish = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<FinishResponse>("/api/games/app-builder/finish", {
        session_id: sessionId,
      });
      setFinishResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to finish");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              AI App Builder
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Build an app from a spec using prompts. Add steps then finish to get a score.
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
        ) : finishResult ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 space-y-6"
          >
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                Full code
              </h2>
              <pre className="mt-2 max-h-96 overflow-auto rounded bg-[var(--color-bg)] p-4 text-sm text-[var(--color-text)] whitespace-pre-wrap">
                {finishResult.full_code}
              </pre>
            </div>
            <div className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-6">
              <p className="font-bold text-[var(--color-text)]">
                Score: {finishResult.score}/100
              </p>
              {finishResult.breakdown && (
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  Completeness: {finishResult.breakdown.completeness ?? 0}/50 · Quality: {finishResult.breakdown.code_quality ?? 0}/50
                </p>
              )}
              <p className="mt-2 text-[var(--color-text)]">{finishResult.feedback}</p>
              <p className="mt-2 text-[var(--color-primary)]">+{finishResult.xp_earned} XP</p>
            </div>
            <button
              onClick={loadChallenge}
              className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
            >
              New Challenge
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 space-y-6"
          >
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                Spec
              </h2>
              <p className="mt-2 text-[var(--color-text)]">{challenge.spec}</p>
              {challenge.hints && challenge.hints.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-sm text-[var(--color-text-muted)]">
                  {challenge.hints.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
              <span className="mt-2 inline-block rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs text-[var(--color-primary)]">
                {challenge.difficulty}
              </span>
            </div>

            {codeParts.length > 0 && (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                  Generated code so far
                </h2>
                <pre className="mt-2 max-h-48 overflow-auto rounded bg-[var(--color-bg)] p-4 text-sm text-[var(--color-text)] whitespace-pre-wrap">
                  {codeParts.join("\n\n")}
                </pre>
              </div>
            )}

            <div>
              <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                {codeParts.length === 0 ? "Your first prompt" : "Add or refine (next prompt)"}
              </h2>
              <PromptBox
                value={prompt}
                onChange={setPrompt}
                onSubmit={handleSubmit}
                disabled={loading}
                placeholder={codeParts.length === 0 ? "E.g. Generate the full Python script for this spec." : "E.g. Add error handling for missing file."}
              />
              <div className="mt-4 flex gap-4">
                <button
                  onClick={handleFinish}
                  disabled={loading || codeParts.length === 0}
                  className="rounded-lg border border-[var(--color-border)] px-6 py-2 text-[var(--color-text)] hover:border-[var(--color-primary)]"
                >
                  Finish and score
                </button>
              </div>
            </div>

            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
