"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { GAMES, ROUTES } from "@/lib/constants";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

export function GameLibraryPreview() {
  return (
    <section className="py-20 px-4">
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="font-heading text-3xl font-bold text-[var(--color-text)]"
      >
        AI Games
      </motion.h2>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {GAMES.map((game) => (
          <motion.div key={game.id} variants={cardVariants}>
            <Link
              href={
                game.available
                  ? `/games/${game.id}`
                  : "#"
              }
              className={`block rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 transition-all ${
                game.available
                  ? "hover:scale-[1.02] hover:border-[var(--color-primary)] hover:shadow-[0_0_20px_rgba(15,240,252,0.2)]"
                  : "cursor-not-allowed opacity-60"
              }`}
            >
              <span className="text-3xl">{game.icon}</span>
              <h3 className="mt-3 text-xl font-semibold text-[var(--color-text)]">
                {game.name}
              </h3>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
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
                  <span className="text-sm font-medium text-[var(--color-primary)]">
                    Play →
                  </span>
                ) : (
                  <span className="text-sm text-[var(--color-text-muted)]">
                    Coming Soon
                  </span>
                )}
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="mt-12 text-center"
      >
        <Link
          href={ROUTES.GAMES}
          className="inline-flex items-center gap-2 text-[var(--color-primary)] hover:underline"
        >
          View All Games →
        </Link>
      </motion.div>
    </section>
  );
}
