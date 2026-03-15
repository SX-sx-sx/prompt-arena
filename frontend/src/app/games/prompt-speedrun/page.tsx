"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";

interface TaskItem {
  task_id: string;
  task_text: string;
  order: number;
}

interface SessionResponse {
  session_id: string;
  tasks: TaskItem[];
}

interface StepResponse {
  correct: boolean;
  ai_response: string;
  time_penalty: number;
  score_so_far: number;
}

interface FinishResponse {
  total_score: number;
  xp_earned: number;
  total_time: number;
}

export default function PromptSpeedrunPage() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [prompt, setPrompt] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [stepResults, setStepResults] = useState<StepResponse[]>([]);
  const [finishResult, setFinishResult] = useState<FinishResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => {
      setElapsed((e) => e + 1);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
    };
  }, [stopTimer]);

  const startSession = useCallback(async () => {
    setError(null);
    setStepResults([]);
    setFinishResult(null);
    setCurrentIndex(0);
    setElapsed(0);
    try {
      const data = await api.get<SessionResponse>("/api/games/prompt-speedrun/session");
      setSession(data);
      setPrompt("");
      startTimer();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start session");
    }
  }, [startTimer]);

  const handleStep = useCallback(async () => {
    if (!session || currentIndex >= session.tasks.length || !prompt.trim()) return;
    const task = session.tasks[currentIndex];
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<StepResponse>("/api/games/prompt-speedrun/step", {
        session_id: session.session_id,
        task_id: task.task_id,
        prompt: prompt.trim(),
        elapsed_seconds: elapsed,
      });
      setStepResults((prev) => [...prev, data]);
      setPrompt("");
      if (currentIndex + 1 >= session.tasks.length) {
        stopTimer();
        const finish = await api.post<FinishResponse>("/api/games/prompt-speedrun/finish", {
          session_id: session.session_id,
        });
        setFinishResult(finish);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [session, currentIndex, prompt, elapsed, stopTimer]);

  const currentTask = session?.tasks[currentIndex];
  const isLastTask = session && currentIndex === session.tasks.length - 1;
  const allDone = finishResult !== null;

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Prompt Speedrun
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Complete each task with a prompt as fast as you can.
            </p>
          </div>
          <Link
            href="/games"
            className="text-sm text-[var(--color-primary)] hover:underline"
          >
            ← Back to Games
          </Link>
        </div>

        {!session ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-12 flex flex-col items-center gap-4"
          >
            <p className="text-[var(--color-text-muted)]">
              You’ll get 5 tasks. For each one, write a prompt that makes the AI fulfill the task. Speed and correctness both count.
            </p>
            <button
              onClick={startSession}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start Speedrun
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : allDone ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center"
          >
            <h2 className="font-heading text-2xl font-bold text-[var(--color-text)]">
              Speedrun complete
            </h2>
            {finishResult && (
              <div className="mt-6 space-y-2">
                <p className="text-[var(--color-text)]">
                  Correct: {stepResults.filter((r) => r.correct).length}/{stepResults.length} tasks
                </p>
                <p className="text-[var(--color-text)]">
                  Score: <span className="font-bold text-[var(--color-primary)]">{finishResult.total_score}</span>/100
                </p>
                <p className="text-[var(--color-text-muted)]">
                  Time: {Math.floor(finishResult.total_time / 60)}m {finishResult.total_time % 60}s
                </p>
                <p className="text-[var(--color-text)]">
                  +{finishResult.xp_earned} XP earned
                </p>
              </div>
            )}
            <button
              onClick={startSession}
              className="mt-8 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
            >
              Play again
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 space-y-6"
          >
            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4">
              <div className="flex gap-2">
                {session.tasks.map((t, i) => (
                  <span
                    key={t.task_id}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                      i < currentIndex
                        ? stepResults[i]?.correct
                          ? "bg-[var(--color-success)]/30 text-[var(--color-success)]"
                          : "bg-[var(--color-error)]/30 text-[var(--color-error)]"
                        : i === currentIndex
                          ? "bg-[var(--color-primary)] text-[var(--color-bg)]"
                          : "bg-[var(--color-border)] text-[var(--color-text-muted)]"
                    }`}
                  >
                    {i < currentIndex ? (stepResults[i]?.correct ? "✓" : "✗") : i + 1}
                  </span>
                ))}
              </div>
              <div className="font-mono text-xl text-[var(--color-text)]">
                {Math.floor(elapsed / 60)}:{(elapsed % 60).toString().padStart(2, "0")}
              </div>
            </div>

            {currentTask && (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                  Task {currentIndex + 1} of {session.tasks.length}
                </h2>
                <p className="mt-2 text-[var(--color-text)]">{currentTask.task_text}</p>
                <div className="mt-6">
                  <h3 className="mb-2 font-heading font-bold text-[var(--color-text)]">Your prompt</h3>
                  <PromptBox
                    value={prompt}
                    onChange={setPrompt}
                    onSubmit={handleStep}
                    disabled={loading}
                    placeholder="Type a prompt that will make the AI do the task..."
                  />
                </div>
              </div>
            )}

            {stepResults[currentIndex] && (
              <div className={`rounded-lg border p-6 ${
                stepResults[currentIndex].correct
                  ? "border-[var(--color-success)]/50 bg-[var(--color-success)]/10"
                  : "border-[var(--color-error)]/50 bg-[var(--color-error)]/10"
              }`}>
                <p className="font-bold text-[var(--color-text)]">
                  {stepResults[currentIndex].correct ? "Correct" : "Incorrect"}
                </p>
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">AI response:</p>
                <p className="mt-1 whitespace-pre-wrap text-[var(--color-text)]">
                  {stepResults[currentIndex].ai_response}
                </p>
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                  Score so far: {stepResults[currentIndex].score_so_far}/100
                </p>
              </div>
            )}

            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
