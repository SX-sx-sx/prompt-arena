"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api, getApiErrorMessage } from "@/lib/api";

export default function ForgotEmailPage() {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmail(null);
    const u = username.trim();
    if (!u) {
      setError("Username is required.");
      return;
    }
    setLoading(true);
    try {
      const data = await api.post<{ email: string }>("/api/auth/forgot-email", {
        username: u,
      });
      setEmail(data.email);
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
          Forgot email
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Enter your username and we’ll show you the email for that account.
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
          {email !== null && (
            <div
              className="rounded-lg border border-[var(--color-success)]/50 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)]"
              role="status"
            >
              Your account email: <strong>{email}</strong>
            </div>
          )}
          <div>
            <label
              htmlFor="forgot-username"
              className="block text-sm font-medium text-[var(--color-text-muted)]"
            >
              Username
            </label>
            <input
              id="forgot-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-2 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
              placeholder="Your username"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)] disabled:opacity-60"
          >
            {loading ? "Looking up…" : "Look up email"}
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
