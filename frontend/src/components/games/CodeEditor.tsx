"use client";

interface CodeEditorProps {
  code: string;
  language: string;
  readOnly?: boolean;
}

export function CodeEditor({ code, language, readOnly = true }: CodeEditorProps) {
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
      <div className="border-b border-[var(--color-border)] px-4 py-2 text-xs text-[var(--color-text-muted)]">
        {language}
      </div>
      <pre className="overflow-x-auto p-4">
        <code className="font-mono text-sm text-[var(--color-text)] whitespace-pre">
          {code}
        </code>
      </pre>
    </div>
  );
}
