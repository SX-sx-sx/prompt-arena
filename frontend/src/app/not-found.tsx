import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4">
      <h1 className="font-heading text-2xl text-[var(--color-text)]">
        404 — Page not found
      </h1>
      <Link
        href="/"
        className="rounded-lg bg-[var(--color-primary)] px-4 py-2 font-medium text-[var(--color-bg)]"
      >
        Go home
      </Link>
    </div>
  );
}
