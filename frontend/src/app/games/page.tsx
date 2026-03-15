"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { GAMES, ROUTES } from "@/lib/constants";

const gameRoutes: Record<string, string> = {
  "prompt-master": ROUTES.PROMPT_MASTER,
  "hallucination-hunter": ROUTES.HALLUCINATION_HUNTER,
  "bug-hunter": ROUTES.BUG_HUNTER,
  "reverse-prompt": ROUTES.REVERSE_PROMPT,
  "prompt-speedrun": ROUTES.PROMPT_SPEEDRUN,
  "bias-buster": ROUTES.BIAS_BUSTER,
  "ai-detective": ROUTES.AI_DETECTIVE,
  "cot-coach": ROUTES.COT_COACH,
  "code-optimizer": ROUTES.CODE_OPTIMIZER,
  "debate-arena": ROUTES.DEBATE_ARENA,
  "injection-defender": ROUTES.INJECTION_DEFENDER,
  "jailbreak-guardian": ROUTES.JAILBREAK_GUARDIAN,
  "escape-room": ROUTES.ESCAPE_ROOM,
  "startup-builder": ROUTES.STARTUP_BUILDER,
  "story-dungeon": ROUTES.STORY_DUNGEON,
  "prompt-artist": ROUTES.PROMPT_ARTIST,
  "ai-app-builder": ROUTES.APP_BUILDER,
  "speed-prompting": ROUTES.SPEED_PROMPTING,
};

export default function GamesPage() {
  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-heading text-4xl font-bold text-[var(--color-text)]"
      >
        AI Game Library
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mt-2 text-[var(--color-text-muted)]"
      >
        Choose a game to start learning AI skills.
      </motion.p>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {GAMES.map((game) => {
          const href = game.available ? gameRoutes[game.id] ?? ROUTES.GAMES : "#";
          return (
            <Link
              key={game.id}
              href={href}
              className={`block rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 transition-all ${
                game.available
                  ? "hover:scale-[1.02] hover:border-[var(--color-primary)] hover:shadow-[0_0_20px_rgba(15,240,252,0.2)]"
                  : "cursor-not-allowed opacity-60"
              }`}
            >
              <span className="text-4xl">{game.icon}</span>
              <h2 className="mt-4 text-xl font-semibold text-[var(--color-text)]">
                {game.name}
              </h2>
              <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                {game.description}
              </p>
              <div className="mt-4 flex items-center justify-between">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    game.difficulty === "easy"
                      ? "bg-[var(--color-success)]/20 text-[var(--color-success)]"
                      : game.difficulty === "medium"
                        ? "bg-[var(--color-warning)]/20 text-[var(--color-warning)]"
                        : "bg-[var(--color-error)]/20 text-[var(--color-error)]"
                  }`}
                >
                  {game.difficulty.toUpperCase()}
                </span>
                {game.available ? (
                  <span className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-bg)]">
                    Play
                  </span>
                ) : (
                  <span className="text-sm text-[var(--color-text-muted)]">
                    Coming Soon
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </motion.div>
    </div>
  );
}
