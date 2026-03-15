"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { GAMES } from "@/lib/constants";

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  total_score: number;
  level: number;
  avatar_url: string | null;
}

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [game, setGame] = useState("global");

  // Backend records App Builder under "app-builder"; frontend GAMES uses "ai-app-builder"
  const apiGame = game === "ai-app-builder" ? "app-builder" : game;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<{ entries: LeaderboardEntry[] }>(`/api/leaderboard?game=${apiGame}&limit=20`)
      .then((data) => {
        if (!cancelled) setEntries(data.entries);
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiGame]);

  const tabs = [
    { id: "global", label: "Global" },
    ...GAMES.map((g) => ({ id: g.id, label: g.name })),
  ];

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-4xl">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-heading text-4xl font-bold text-[var(--color-text)]"
        >
          Leaderboard
        </motion.h1>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="mt-6 flex flex-nowrap gap-2 overflow-x-auto border-b border-[var(--color-border)] pb-px scrollbar-hide"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setGame(tab.id)}
              className={`shrink-0 border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                game === tab.id
                  ? "border-[var(--color-primary)] text-[var(--color-primary)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </motion.div>

        {loading ? (
          <div className="mt-12 text-center text-[var(--color-text-muted)]">
            Loading...
          </div>
        ) : entries.length === 0 ? (
          <div className="mt-12 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
            <p className="text-[var(--color-text)]">No entries yet.</p>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Play games to earn XP and appear on the leaderboard.
            </p>
          </div>
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-12 flex justify-center gap-8 border-b border-[var(--color-border)] pb-8"
            >
              {[1, 0, 2].map((pos) => {
                const entry = entries[pos];
                if (!entry) return null;
                const isFirst = pos === 0;
                return (
                  <div
                    key={entry.user_id}
                    className="flex flex-col items-center"
                    style={{
                      transform: isFirst ? "translateY(-8px)" : undefined,
                    }}
                  >
                    <span className="text-2xl">
                      {isFirst ? "🥇" : pos === 1 ? "🥈" : "🥉"}
                    </span>
                  <div className="mt-2 h-12 w-12 rounded-full bg-[var(--color-surface-hover)]" />
                  <p className="mt-2 font-medium text-[var(--color-text)]">
                    {entry.username}
                  </p>
                  <p className="text-sm text-[var(--color-text-muted)]">
                    Lv {entry.level}
                  </p>
                  <p className="font-mono text-[var(--color-primary)]">
                    {entry.total_score} XP
                  </p>
                </div>
                );
              })}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mt-8 overflow-x-auto rounded-lg border border-[var(--color-border)]"
            >
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
                    <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-muted)]">
                      Rank
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-muted)]">
                      Player
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-[var(--color-text-muted)]">
                      Score
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-[var(--color-text-muted)]">
                      Level
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr
                      key={entry.user_id}
                      className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface)]/50"
                    >
                      <td className="px-4 py-3 font-mono text-[var(--color-text-muted)]">
                        {entry.rank}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                        {entry.username}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[var(--color-primary)]">
                        {entry.total_score}
                      </td>
                      <td className="px-4 py-3 text-right text-[var(--color-text-muted)]">
                        {entry.level}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </>
        )}
      </div>
    </div>
  );
}
