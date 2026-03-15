"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Challenge {
  challenge_id: string;
  topic: string;
  stance: string;
}

interface FinishResponse {
  score: number;
  breakdown: Record<string, number>;
  feedback: string;
  xp_earned: number;
}

export default function DebateArenaPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [finishResult, setFinishResult] = useState<FinishResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    setFinishResult(null);
    setMessages([]);
    setSessionId(null);
    try {
      const data = await api.get<Challenge>("/api/games/debate-arena/challenge");
      setChallenge(data);
      const startRes = await api.post<{ session_id: string }>("/api/games/debate-arena/start", {
        challenge_id: data.challenge_id,
      });
      setSessionId(startRes.session_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  const sendMessage = useCallback(async () => {
    if (!sessionId || !input.trim()) return;
    setLoading(true);
    setError(null);
    const userMsg = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    try {
      const data = await api.post<{ ai_response: string }>("/api/games/debate-arena/message", {
        session_id: sessionId,
        message: userMsg,
      });
      setMessages((m) => [...m, { role: "assistant", content: data.ai_response }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
      setMessages((m) => m.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }, [sessionId, input]);

  const finish = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<FinishResponse>("/api/games/debate-arena/finish", {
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
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              AI Debate Arena
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Argue your stance; the AI plays devil&apos;s advocate.
            </p>
          </div>
          <Link href="/games" className="text-sm text-[var(--color-primary)] hover:underline">
            ← Back to Games
          </Link>
        </div>

        {!challenge ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-4">
            <button
              onClick={loadChallenge}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Start debate
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : finishResult ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
            <h2 className="font-heading text-xl font-bold text-[var(--color-text)]">Debate complete</h2>
            <p className="mt-2 text-[var(--color-text)]">Score: <span className="text-[var(--color-primary)]">{finishResult.score}</span>/100</p>
            <p className="mt-1 text-[var(--color-text)]">{finishResult.feedback}</p>
            <p className="mt-2 text-[var(--color-primary)]">+{finishResult.xp_earned} XP</p>
            <button onClick={loadChallenge} className="mt-6 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]">
              New debate
            </button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-4">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <p className="text-[var(--color-text)]"><strong>Topic:</strong> {challenge.topic}</p>
              <p className="mt-1 text-[var(--color-text-muted)]"><strong>Your stance:</strong> {challenge.stance}</p>
            </div>
            <div className="flex flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 max-h-96 overflow-y-auto">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-lg p-3 ${m.role === "user" ? "ml-8 bg-[var(--color-primary)]/20" : "mr-8 bg-[var(--color-border)]/30"}`}
                >
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">{m.role === "user" ? "You" : "AI"}</p>
                  <p className="mt-1 text-[var(--color-text)]">{m.content}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Your argument..."
                className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[var(--color-text)]"
              />
              <button
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-[var(--color-bg)] disabled:opacity-50"
              >
                Send
              </button>
              <button
                onClick={finish}
                disabled={loading}
                className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                End debate
              </button>
            </div>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
