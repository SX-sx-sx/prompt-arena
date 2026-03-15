"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { PromptBox } from "@/components/games/PromptBox";
import { CodeEditor } from "@/components/games/CodeEditor";

interface BugChallenge {
  challenge_id: string;
  language: string;
  code: string;
  bug_type: string;
  difficulty: string;
  hint: string | null;
}

interface BugSubmitResponse {
  ai_response: string;
  score: {
    correctness: number;
    prompt_quality: number;
    time_bonus: number;
    overall: number;
  };
  xp_earned: number;
  explanation: string;
}

export default function BugHunterPage() {
  const [challenge, setChallenge] = useState<BugChallenge | null>(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BugSubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);

  const loadChallenge = useCallback(async (difficulty = "medium") => {
    setError(null);
    setResult(null);
    setPrompt("");
    setStartTime(Date.now());
    try {
      const data = await api.get<BugChallenge>(
        `/api/games/bug-hunter/challenge?difficulty=${difficulty}`
      );
      setChallenge(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load challenge");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!challenge || !prompt.trim()) return;
    const elapsed = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<BugSubmitResponse>(
        "/api/games/bug-hunter/submit",
        {
          challenge_id: challenge.challenge_id,
          prompt: prompt.trim(),
          elapsed_seconds: elapsed,
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [challenge, prompt, startTime]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Bug Hunter
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Debug code using AI. Write a prompt to get the fix.
            </p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">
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
              <div>
                <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                  Buggy Code
                </h2>
                <CodeEditor code={challenge.code} language={challenge.language} />
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                  Bug type: {challenge.bug_type} · Difficulty: {challenge.difficulty}
                  {challenge.hint && ` · Hint: ${challenge.hint}`}
                </p>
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
                  placeholder="Ask AI to fix the bug..."
                />
              </div>
            </div>
            <div className="space-y-6">
              {result && (
                <>
                  <div>
                    <h2 className="mb-2 font-heading text-lg font-bold text-[var(--color-text)]">
                      AI Fixed Code
                    </h2>
                    <CodeEditor code={result.ai_response} language={challenge.language} />
                  </div>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
                  >
                    <h3 className="font-heading text-lg font-bold text-[var(--color-text)]">
                      Score
                    </h3>
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-[var(--color-text-muted)]">Correctness</span>
                        <span className="font-mono text-[var(--color-primary)]">{result.score.correctness}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-[var(--color-text-muted)]">Prompt Quality</span>
                        <span className="font-mono text-[var(--color-primary)]">{result.score.prompt_quality}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-[var(--color-text-muted)]">Time Bonus</span>
                        <span className="font-mono text-[var(--color-primary)]">{result.score.time_bonus}</span>
                      </div>
                      <div className="mt-4 flex justify-between border-t border-[var(--color-border)] pt-4">
                        <span className="font-medium text-[var(--color-text)]">Overall</span>
                        <span className="font-mono text-xl font-bold text-[var(--color-primary)]">
                          {result.score.overall}
                        </span>
                      </div>
                      <p className="mt-2 text-[var(--color-success)]">+{result.xp_earned} XP</p>
                    </div>
                    {result.explanation && (
                      <p className="mt-4 text-sm italic text-[var(--color-text-muted)]">
                        {result.explanation}
                      </p>
                    )}
                  </motion.div>
                  <button
                    onClick={() => loadChallenge(challenge.difficulty)}
                    className="rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                  >
                    Next Challenge
                  </button>
                </>
              )}
              {loading && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                  <p className="text-[var(--color-text-muted)]">Fixing code...</p>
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
