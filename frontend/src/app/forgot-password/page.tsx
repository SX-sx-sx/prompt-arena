"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api, getApiErrorMessage } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; reset_link?: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const data = await api.post<{ message: string; reset_link?: string }>(
        "/api/auth/forgot-password",
        { email: email.trim().toLowerCase() }
      );
      setResult(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-[0_0_20px_rgba(15,240,252,0.08)]"
      >
        <h1 className="font-heading text-2xl font-bold text-[var(--color-text)]">
          Forgot password
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Enter your email and we’ll give you a link to reset your password.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {error && (
            <div
              className="rounded-lg border border-[var(--color-error)]/50 bg-[var(--color-error)]/10 px-4 py-3 text-sm text-[var(--color-error)]"
              role="alert"
            >
              {error}
            </div>
          )}
          {result && (
            <div
              className="rounded-lg border border-[var(--color-success)]/50 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)] space-y-2"
              role="status"
            >
              <p>{result.message}</p>
              {result.reset_link && (
                <p>
                  <Link
                    href={result.reset_link}
                    className="font-medium underline hover:no-underline"
                  >
                    Reset password →
                  </Link>
                </p>
              )}
            </div>
          )}
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[var(--color-text-muted)]"
            >
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
              placeholder="you@example.com"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)] disabled:opacity-60"
          >
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
          <Link
            href="/login"
            className="font-medium text-[var(--color-primary)] hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
