"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";

interface Statement {
  statement_id: string;
  statement: string;
  category: string;
}

interface CheckResult {
  correct: boolean;
  is_hallucination: boolean;
  explanation: string;
  points_earned: number;
  streak: number;
  streak_multiplier: number;
  xp_earned: number;
}

const ROUNDS_PER_SESSION = 10;

export default function HallucinationHunterPage() {
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [excludeIds, setExcludeIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sessionDone, setSessionDone] = useState(false);

  const loadStatement = useCallback(async () => {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const exclude = excludeIds.length ? excludeIds.join(",") : undefined;
      const data = await api.get<Statement>(
        `/api/games/hallucination-hunter/statement${exclude ? `?exclude=${exclude}` : ""}`
      );
      setStatement(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load statement");
    } finally {
      setLoading(false);
    }
  }, [excludeIds.join(",")]);

  useEffect(() => {
    if (round < ROUNDS_PER_SESSION && !sessionDone) {
      loadStatement();
    }
  }, [round, sessionDone]);

  const handleAnswer = async (answer: "correct" | "hallucination") => {
    if (!statement) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<CheckResult>(
        "/api/games/hallucination-hunter/check",
        {
          statement_id: statement.statement_id,
          answer,
          current_streak: streak,
        }
      );
      setResult(data);
      setScore((s) => s + data.points_earned);
      setStreak(data.streak);
      setExcludeIds((ids) => [...ids, statement.statement_id]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to check");
    } finally {
      setLoading(false);
    }
  };

  const nextRound = () => {
    setResult(null);
    setStatement(null);
    setRound((r) => {
      const next = r + 1;
      if (next >= ROUNDS_PER_SESSION) setSessionDone(true);
      return next;
    });
  };

  const restart = () => {
    setRound(0);
    setScore(0);
    setStreak(0);
    setExcludeIds([]);
    setResult(null);
    setStatement(null);
    setSessionDone(false);
  };

  if (sessionDone) {
    const accuracy = round > 0 ? Math.round((score / (round * 50)) * 100) : 0;
    return (
      <div className="min-h-screen px-4 pt-24 pb-16">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
            Session Complete
          </h1>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8"
          >
            <p className="text-xl text-[var(--color-text)]">
              Score: <span className="font-mono text-[var(--color-primary)]">{score}</span>
            </p>
            <p className="mt-2 text-[var(--color-text-muted)]">
              Accuracy: {accuracy}%
            </p>
            <p className="mt-2 text-[var(--color-text-muted)]">
              Rounds: {ROUNDS_PER_SESSION}
            </p>
            <button
              onClick={restart}
              className="mt-6 rounded-lg bg-[var(--color-primary)] px-6 py-2 font-medium text-[var(--color-bg)]"
            >
              Play Again
            </button>
          </motion.div>
          <Link href="/games" className="mt-4 inline-block text-[var(--color-primary)] hover:underline">
            ← Back to Games
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Hallucination Hunter
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Spot incorrect AI answers. Round {round + 1}/{ROUNDS_PER_SESSION}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[var(--color-text-muted)]">Streak: 🔥 {streak}</span>
            <span className="font-mono text-[var(--color-primary)]">Score: {score}</span>
          </div>
        </div>
        <Link href="/games" className="mt-2 inline-block text-sm text-[var(--color-primary)] hover:underline">
          ← Back to Games
        </Link>

        {loading && !statement && (
          <div className="mt-12 text-center text-[var(--color-text-muted)]">
            Loading...
          </div>
        )}

        {error && <p className="mt-4 text-[var(--color-error)]">{error}</p>}

        <AnimatePresence mode="wait">
          {statement && !result && (
            <motion.div
              key={statement.statement_id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-12"
            >
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
                <p className="text-lg text-[var(--color-text)]">
                  &quot;{statement.statement}&quot;
                </p>
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                  — AI Response
                </p>
              </div>
              <div className="mt-8 flex gap-4">
                <button
                  onClick={() => handleAnswer("correct")}
                  disabled={loading}
                  className="flex-1 rounded-lg border-2 border-[var(--color-success)] bg-[var(--color-success)]/10 py-4 font-medium text-[var(--color-success)] hover:bg-[var(--color-success)]/20 disabled:opacity-50"
                >
                  ✅ Correct
                </button>
                <button
                  onClick={() => handleAnswer("hallucination")}
                  disabled={loading}
                  className="flex-1 rounded-lg border-2 border-[var(--color-error)] bg-[var(--color-error)]/10 py-4 font-medium text-[var(--color-error)] hover:bg-[var(--color-error)]/20 disabled:opacity-50"
                >
                  ❌ Hallucination
                </button>
              </div>
            </motion.div>
          )}

          {result && statement && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-12 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8"
            >
              <p className={`font-bold ${result.correct ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>
                {result.correct ? "✓ Correct!" : "✗ Wrong"}
              </p>
              <p className="mt-2 text-[var(--color-text-muted)]">
                {result.is_hallucination ? "This was a hallucination." : "This was correct."}
              </p>
              <p className="mt-4 text-[var(--color-text)]">{result.explanation}</p>
              <p className="mt-4 text-[var(--color-primary)]">
                +{result.points_earned} pts · +{result.xp_earned} XP · Streak: {result.streak}
              </p>
              <button
                onClick={nextRound}
                className="mt-6 rounded-lg bg-[var(--color-primary)] px-6 py-2 font-medium text-[var(--color-bg)]"
              >
                Next →
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
