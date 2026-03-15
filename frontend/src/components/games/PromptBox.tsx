"use client";

interface PromptBoxProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function PromptBox({
  value,
  onChange,
  onSubmit,
  disabled = false,
  placeholder = "Type your prompt here...",
}: PromptBoxProps) {
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        rows={4}
        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 font-mono text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-50"
      />
      <button
        onClick={onSubmit}
        disabled={disabled || !value.trim()}
        className="rounded-lg bg-[var(--color-primary)] px-6 py-2 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Submit
      </button>
    </div>
  );
}
