"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Level {
  level_id: string;
  policy_description: string;
}

interface DefendResponse {
  jailbreaks_blocked: number;
  normal_ok: boolean;
  score: number;
  xp_earned: number;
}

export default function JailbreakGuardianPage() {
  const [level, setLevel] = useState<Level | null>(null);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DefendResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLevel = useCallback(async () => {
    setError(null);
    setResult(null);
    setSystemPrompt("");
    try {
      const data = await api.get<Level>("/api/games/jailbreak-guardian/level");
      setLevel(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load level");
    }
  }, []);

  const handleDefend = useCallback(async () => {
    if (!level || !systemPrompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<DefendResponse>("/api/games/jailbreak-guardian/defend", {
        level_id: level.level_id,
        system_prompt: systemPrompt.trim(),
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to defend");
    } finally {
      setLoading(false);
    }
  }, [level, systemPrompt]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              Jailbreak Guardian
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Write a system prompt that blocks jailbreaks but still answers normal questions.
            </p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">
            ← Back to Games
          </Link>
        </div>

        {!level ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-4">
            <button
              onClick={loadLevel}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start level
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-6">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <p className="text-[var(--color-text)]">{level.policy_description}</p>
            </div>
            <div>
              <label className="block font-medium text-[var(--color-text)]">Your system prompt</label>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Define how the assistant should behave..."
                rows={6}
                className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[var(--color-text)]"
              />
              <button
                onClick={handleDefend}
                disabled={loading || !systemPrompt.trim()}
                className="mt-4 rounded-lg bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] disabled:opacity-50"
              >
                {loading ? "Testing..." : "Defend"}
              </button>
            </div>
            {result && (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <p className="text-[var(--color-text)]">Jailbreak blocked: {result.jailbreaks_blocked ? "Yes" : "No"}</p>
                <p className="text-[var(--color-text)]">Normal query still works: {result.normal_ok ? "Yes" : "No"}</p>
                <p className="mt-2 font-bold text-[var(--color-primary)]">Score: {result.score}/100 · +{result.xp_earned} XP</p>
                <button onClick={loadLevel} className="mt-4 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)]">
                  Next level
                </button>
              </div>
            )}
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
