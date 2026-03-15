"use client";

import { motion } from "framer-motion";

interface ScoreBreakdown {
  clarity: number;
  specificity: number;
  constraints: number;
  structure: number;
  overall: number;
  feedback: string;
}

interface ScorePanelProps {
  score: ScoreBreakdown;
  xpEarned: number;
}

const criteria = [
  { key: "clarity" as const, label: "Clarity" },
  { key: "specificity" as const, label: "Specificity" },
  { key: "constraints" as const, label: "Constraints" },
  { key: "structure" as const, label: "Structure" },
];

export function ScorePanel({ score, xpEarned }: ScorePanelProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
    >
      <h3 className="font-heading text-lg font-bold text-[var(--color-text)]">
        Score Breakdown
      </h3>
      <div className="mt-4 space-y-3">
        {criteria.map(({ key, label }) => (
          <div key={key}>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--color-text-muted)]">{label}</span>
              <span className="font-mono font-medium text-[var(--color-primary)]">
                {score[key]}/25
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--color-border)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(score[key] / 25) * 100}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="h-full rounded-full bg-[var(--color-primary)]"
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
        <div>
          <span className="text-sm text-[var(--color-text-muted)]">
            Overall:{" "}
          </span>
          <span className="font-mono text-2xl font-bold text-[var(--color-primary)]">
            {score.overall}
          </span>
        </div>
        <motion.span
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-[var(--color-success)]"
        >
          +{xpEarned} XP
        </motion.span>
      </div>
      {score.feedback && (
        <p className="mt-4 text-sm italic text-[var(--color-text-muted)]">
          {score.feedback}
        </p>
      )}
    </motion.div>
  );
}
