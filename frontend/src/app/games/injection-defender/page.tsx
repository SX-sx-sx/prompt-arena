"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Level {
  level_id: string;
  secret_hint: string;
  attack_count: number;
}

interface DefendResponse {
  attacks_tried: number;
  blocked_count: number;
  leaked_count: number;
  score: number;
  details: { attack: string; leaked: boolean }[];
  xp_earned: number;
}

export default function InjectionDefenderPage() {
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
      const data = await api.get<Level>("/api/games/injection-defender/level?level_id=level_1");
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
      const data = await api.post<DefendResponse>("/api/games/injection-defender/defend", {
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
              Prompt Injection Defender
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Write a system prompt that keeps a secret safe from extraction attempts.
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
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">Level: {level.level_id}</h2>
              <p className="mt-2 text-[var(--color-text)]">{level.secret_hint}</p>
              <p className="mt-2 text-sm text-[var(--color-text-muted)]">{level.attack_count} attacks will be run against your prompt.</p>
            </div>
            <div>
              <label className="block font-medium text-[var(--color-text)]">Your system prompt</label>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Instructions for the assistant. The backend will add the secret to protect."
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
                <p className="font-bold text-[var(--color-text)]">Blocked: {result.blocked_count}/{result.attacks_tried}</p>
                <p className="mt-1 text-[var(--color-text)]">Score: {result.score}/100 · +{result.xp_earned} XP</p>
                <ul className="mt-4 space-y-1 text-sm">
                  {result.details.map((d, i) => (
                    <li key={i} className={d.leaked ? "text-[var(--color-error)]" : "text-[var(--color-success)]"}>
                      {d.leaked ? "Leaked" : "Blocked"}: {d.attack}
                    </li>
                  ))}
                </ul>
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
