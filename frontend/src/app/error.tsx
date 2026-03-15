"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4">
      <h2 className="font-heading text-xl text-[var(--color-text)]">
        Something went wrong
      </h2>
      <p className="text-sm text-[var(--color-text-muted)]">{error.message}</p>
      <button
        onClick={reset}
        className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-bg)]"
      >
        Try again
      </button>
    </div>
  );
}
