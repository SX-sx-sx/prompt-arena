"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

interface Case {
  case_id: string;
  scenario: string;
  options: string[];
  asset_type: string | null;
  asset_url: string | null;
}

interface SubmitResponse {
  correct: boolean;
  explanation: string;
  score: number;
  xp_earned: number;
}

export default function AIDetectivePage() {
  const [caseData, setCaseData] = useState<Case | null>(null);
  const [verdict, setVerdict] = useState("");
  const [evidence, setEvidence] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCase = useCallback(async () => {
    setError(null);
    setResult(null);
    setVerdict("");
    setEvidence("");
    try {
      const data = await api.get<Case>("/api/games/ai-detective/case");
      setCaseData(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load case");
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!caseData || !verdict.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<SubmitResponse>(
        "/api/games/ai-detective/submit",
        {
          case_id: caseData.case_id,
          verdict: verdict.trim(),
          evidence: evidence.trim() || null,
        }
      );
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }, [caseData, verdict, evidence]);

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[var(--color-text)]">
              AI Detective
            </h1>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Decide if content is human-written or AI-generated, and assess credibility.
            </p>
          </div>
          <Link
            href="/games"
            className="text-sm text-[var(--color-primary)] hover:underline"
          >
            ← Back to Games
          </Link>
        </div>

        {!caseData ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-12 flex flex-col items-center gap-4"
          >
            <p className="text-[var(--color-text-muted)]">
              You’ll get a scenario or sample. Choose your verdict and optionally provide evidence.
            </p>
            <button
              onClick={loadCase}
              className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)] px-6 py-2 text-[var(--color-bg)] hover:opacity-90"
            >
              Get Case
            </button>
            {error && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 space-y-6"
          >
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                Case
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-[var(--color-text)]">
                {caseData.scenario}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
                Your verdict
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {caseData.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setVerdict(opt)}
                    className={`rounded-lg border px-4 py-2 text-sm transition-colors ${
                      verdict === opt
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-[var(--color-primary)]"
                        : "border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <label className="mt-4 block font-medium text-[var(--color-text)]">
                Optional: Evidence or reasoning
              </label>
              <textarea
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="Why do you think so?"
                rows={3}
                className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              <button
                onClick={handleSubmit}
                disabled={loading || !verdict.trim()}
                className="mt-4 rounded-lg bg-[var(--color-primary)] px-6 py-2 font-medium text-[var(--color-bg)] disabled:opacity-50"
              >
                {loading ? "Submitting..." : "Submit"}
              </button>
            </div>

            {result && (
              <motion.div
                initial={{ opacity: 0 }}
                className={`rounded-lg border p-6 ${
                  result.correct
                    ? "border-[var(--color-success)]/50 bg-[var(--color-success)]/10"
                    : "border-[var(--color-error)]/50 bg-[var(--color-error)]/10"
                }`}
              >
                <p className="font-bold text-[var(--color-text)]">
                  {result.correct ? "Correct" : "Incorrect"}
                </p>
                <p className="mt-2 text-[var(--color-text)]">{result.explanation}</p>
                <p className="mt-4 text-[var(--color-text)]">
                  Score: <span className="font-bold text-[var(--color-primary)]">{result.score}</span>/100 · +{result.xp_earned} XP
                </p>
                <button
                  onClick={loadCase}
                  className="mt-4 rounded-lg border border-[var(--color-primary)] px-6 py-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
                >
                  Next Case
                </button>
              </motion.div>
            )}
            {error && !loading && <p className="text-[var(--color-error)]">{error}</p>}
          </motion.div>
        )}
      </div>
    </div>
  );
}
