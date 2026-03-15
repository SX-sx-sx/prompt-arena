"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

const STAGES = ["problem", "solution", "market", "pitch"];

export default function StartupBuilderPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [content, setContent] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [finishResult, setFinishResult] = useState<{ score: number; feedback: string; xp_earned: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startGame = useCallback(async () => {
    setError(null);
    setFinishResult(null);
    setStageIndex(0);
    setContent("");
    setFeedback(null);
    try {
      const data = await api.post<{ session_id: string }>("/api/games/startup-builder/start");
      setSessionId(data.session_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
    }
  }, []);

  const submitStep = useCallback(async () => {
    if (!sessionId || !content.trim()) return;
    const stage = STAGES[stageIndex];
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<{ ai_response: string; next_stage: string | null }>("/api/games/startup-builder/step", {
        session_id: sessionId,
        stage,
        content: content.trim(),
      });
      setFeedback(data.ai_response);
      if (data.next_stage) {
        setStageIndex(STAGES.indexOf(data.next_stage));
        setContent("");
      } else {
        const finish = await api.post<{ score: number; feedback: string; xp_earned: number }>("/api/games/startup-builder/finish", {
          session_id: sessionId,
        });
        setFinishResult(finish);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [sessionId, stageIndex, content]);

  const nextStage = useCallback(() => {
    setFeedback(null);
    setContent("");
  }, []);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">AI Startup Builder</h1>
            <p className="mt-1 text-[var(--color-text-muted)]">Build a startup pitch step by step with AI feedback.</p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">← Back to Games</Link>
        </div>

        {!sessionId ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-4">
            <button
              onClick={startGame}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : finishResult ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <h2 className="font-heading text-xl font-bold text-[var(--color-text)]">Pitch complete</h2>
            <p className="mt-2 text-[var(--color-text)]">Score: {finishResult.score}/100</p>
            <p className="mt-1 text-[var(--color-text)]">{finishResult.feedback}</p>
            <p className="mt-2 text-[var(--color-primary)]">+{finishResult.xp_earned} XP</p>
            <button onClick={startGame} className="mt-6 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)]">New pitch</button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-6">
            <div className="flex gap-2">
              {STAGES.map((s, i) => (
                <span
                  key={s}
                  className={`rounded-full px-3 py-1 text-sm ${i === stageIndex ? "bg-[var(--color-primary)] text-[var(--color-bg)]" : "bg-[var(--color-border)] text-[var(--color-text-muted)]"}`}
                >
                  {s}
                </span>
              ))}
            </div>
            <div>
              <label className="block font-medium text-[var(--color-text)] capitalize">{STAGES[stageIndex]}</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`Describe your ${STAGES[stageIndex]}...`}
                rows={4}
                className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[var(--color-text)]"
              />
              {feedback && (
                <div className="mt-4 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-4">
                  <p className="text-[var(--color-text)]">{feedback}</p>
                  <button onClick={nextStage} className="mt-2 text-sm text-[var(--color-primary)] hover:underline">
                    Next stage →
                  </button>
                </div>
              )}
              <button
                onClick={submitStep}
                disabled={loading || !content.trim()}
                className="mt-4 rounded-lg bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] disabled:opacity-50"
              >
                {loading ? "Submitting..." : feedback ? "Continue" : "Get feedback"}
              </button>
            </div>
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
