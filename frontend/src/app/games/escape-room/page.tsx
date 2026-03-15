"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Puzzle {
  puzzle_id: string;
  content: string;
  puzzle_type: string;
  order: number;
}

export default function EscapeRoomPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<{ correct: boolean; next_puzzle: Puzzle | null; completed: boolean; score: number; xp_earned: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startGame = useCallback(async () => {
    setError(null);
    setLastResult(null);
    setAnswer("");
    setPuzzle(null);
    try {
      const data = await api.post<{ session_id: string; first_puzzle: Puzzle }>("/api/games/escape-room/start");
      setSessionId(data.session_id);
      setPuzzle(data.first_puzzle);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
    }
  }, []);

  const submitAnswer = useCallback(async () => {
    if (!sessionId || !puzzle || !answer.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<{
        correct: boolean;
        next_puzzle: Puzzle | null;
        completed: boolean;
        score: number;
        xp_earned: number;
      }>("/api/games/escape-room/solve", {
        session_id: sessionId,
        puzzle_id: puzzle.puzzle_id,
        player_answer: answer.trim(),
        ai_prompt_used: null,
      });
      setLastResult(data);
      setAnswer("");
      if (data.next_puzzle) setPuzzle(data.next_puzzle);
      else if (data.completed) setPuzzle(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [sessionId, puzzle, answer]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">AI Escape Room</h1>
            <p className="mt-1 text-[var(--color-text-muted)]">Solve puzzles in order. Use the AI if you want.</p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">← Back to Games</Link>
        </div>

        {!sessionId ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-4">
            <button
              onClick={startGame}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start escape room
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : lastResult?.completed ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <h2 className="font-heading text-xl font-bold text-[var(--color-text)]">You escaped!</h2>
            <p className="mt-2 text-[var(--color-text)]">Score: {lastResult.score}/100 · +{lastResult.xp_earned} XP</p>
            <button onClick={startGame} className="mt-6 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)]">Play again</button>
          </motion.div>
        ) : puzzle ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-4">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <p className="text-[var(--color-text)]">{puzzle.content}</p>
            </div>
            {lastResult && !lastResult.correct && (
              <p className="text-[var(--color-error)]">Incorrect. Try again.</p>
            )}
            <div className="flex gap-2">
              <input
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
                placeholder="Your answer"
                className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[var(--color-text)]"
              />
              <button
                onClick={submitAnswer}
                disabled={loading || !answer.trim()}
                className="rounded-lg bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] disabled:opacity-50"
              >
                Submit
              </button>
            </div>
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}
