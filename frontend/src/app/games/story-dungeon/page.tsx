"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

export default function StoryDungeonPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [narrative, setNarrative] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [ended, setEnded] = useState(false);
  const [finishResult, setFinishResult] = useState<{ score: number; xp_earned: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [narrative]);

  const startGame = useCallback(async (theme?: string) => {
    setError(null);
    setFinishResult(null);
    setNarrative([]);
    setInput("");
    setEnded(false);
    setLoading(true);
    try {
      const data = await api.post<{ session_id: string; initial_narrative: string | null }>("/api/games/story-dungeon/start", {
        theme: theme || null,
      });
      setSessionId(data.session_id);
      if (data.initial_narrative) setNarrative([data.initial_narrative]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
    } finally {
      setLoading(false);
    }
  }, []);

  const act = useCallback(async () => {
    if (!sessionId || !input.trim()) return;
    setLoading(true);
    setError(null);
    const msg = input.trim();
    setInput("");
    try {
      const data = await api.post<{ narrative_chunk: string; turn_number: number; is_ending: boolean }>("/api/games/story-dungeon/act", {
        session_id: sessionId,
        player_prompt: msg,
      });
      setNarrative((n) => [...n, `Player: ${msg}`, data.narrative_chunk]);
      if (data.is_ending) {
        setEnded(true);
        const finish = await api.post<{ score: number; xp_earned: number }>("/api/games/story-dungeon/finish", {
          session_id: sessionId,
        });
        setFinishResult(finish);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to act");
    } finally {
      setLoading(false);
    }
  }, [sessionId, input]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">AI Story Dungeon</h1>
            <p className="mt-1 text-[var(--color-text-muted)]">Co-create an adventure with the AI.</p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">← Back to Games</Link>
        </div>

        {!sessionId ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-4">
            <button
              onClick={() => startGame()}
              disabled={loading}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Generating opening…" : "Start story"}
            </button>
            {loading && (
              <p className="text-sm text-[var(--color-text-muted)]">The AI is writing the first scene (may take 15 to 60 seconds).</p>
            )}
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : finishResult ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <h2 className="font-heading text-xl font-bold text-[var(--color-text)]">The end</h2>
            <p className="mt-2 text-[var(--color-text)]">Score: {finishResult.score} · +{finishResult.xp_earned} XP</p>
            <button onClick={() => startGame()} className="mt-6 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)]">New story</button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-4">
            <div
              ref={scrollRef}
              className="max-h-96 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 whitespace-pre-wrap text-[var(--color-text)]"
            >
              {narrative.map((para, i) => (
                <p key={i} className="mb-4 last:mb-0">{para}</p>
              ))}
            </div>
            {!ended && (
              <div className="flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && act()}
                  placeholder="What do you do?"
                  className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[var(--color-text)]"
                />
                <button
                  onClick={act}
                  disabled={loading || !input.trim()}
                  className="rounded-lg bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] disabled:opacity-50"
                >
                  {loading ? "..." : "Act"}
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
