"use client";

import { use, Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

type SearchParamsPromise = Promise<{ [key: string]: string | string[] | undefined }>;

function ResetPasswordFallback() {
  return (
    <div className="min-h-screen px-4 pt-24 pb-16 flex items-center justify-center">
      <p className="text-[var(--color-text-muted)]">Loading…</p>
    </div>
  );
}

function getTokenFromResolved(
  resolved: { [key: string]: string | string[] | undefined } | null
): string {
  if (!resolved?.token) return "";
  const t = resolved.token;
  return typeof t === "string" ? t : t[0] ?? "";
}

function ResetPasswordWithSearchParams({
  searchParams,
  params,
}: {
  searchParams: SearchParamsPromise;
  params: Promise<Record<string, string | string[]>>;
}) {
  use(params);
  const resolved = use(searchParams);
  const tokenFromUrl = getTokenFromResolved(resolved ?? null);
  return <ResetPasswordForm tokenFromUrl={tokenFromUrl} />;
}

type PageProps = {
  searchParams?: SearchParamsPromise;
  params?: Promise<Record<string, string | string[]>>;
};

export default function ResetPasswordPage({ searchParams, params }: PageProps) {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordWithSearchParams
        searchParams={searchParams ?? Promise.resolve({})}
        params={params ?? Promise.resolve({})}
      />
    </Suspense>
  );
}

function ResetPasswordForm({ tokenFromUrl }: { tokenFromUrl: string }) {
  const router = useRouter();
  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setToken((t) => t || tokenFromUrl);
  }, [tokenFromUrl]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    const t = token.trim();
    if (!t) {
      setError("Reset link is invalid or missing. Use the link from your forgot-password request.");
      return;
    }
    setLoading(true);
    try {
      await api.post("/api/auth/reset-password", { token: t, new_password: password });
      setSuccess(true);
      setTimeout(() => router.push("/login"), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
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
          Reset password
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Enter your new password below.
        </p>

        {success ? (
          <div
            className="mt-6 rounded-lg border border-[var(--color-success)]/50 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)]"
            role="status"
          >
            Password has been reset. Redirecting to sign in…
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            {error && (
              <div
                className="rounded-lg border border-[var(--color-error)]/50 bg-[var(--color-error)]/10 px-4 py-3 text-sm text-[var(--color-error)]"
                role="alert"
              >
                {error}
              </div>
            )}
            {!tokenFromUrl && (
              <div>
                <label
                  htmlFor="reset-token"
                  className="block text-sm font-medium text-[var(--color-text-muted)]"
                >
                  Reset token (from email or forgot-password link)
                </label>
                <input
                  id="reset-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                  placeholder="Paste the token from your reset link"
                />
              </div>
            )}
            <div>
              <label
                htmlFor="reset-password"
                className="block text-sm font-medium text-[var(--color-text-muted)]"
              >
                New password
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                placeholder="At least 6 characters"
              />
            </div>
            <div>
              <label
                htmlFor="reset-confirm"
                className="block text-sm font-medium text-[var(--color-text-muted)]"
              >
                Confirm password
              </label>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                placeholder="Same as above"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)] disabled:opacity-60"
            >
              {loading ? "Resetting…" : "Reset password"}
            </button>
          </form>
        )}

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
