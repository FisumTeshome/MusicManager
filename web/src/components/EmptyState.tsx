import React from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/50 px-6 py-14 text-center">
      <svg
        width="88"
        height="88"
        viewBox="0 0 88 88"
        fill="none"
        className="mb-4 text-accent/80"
        aria-hidden="true"
      >
        <circle cx="44" cy="44" r="40" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
        <circle cx="44" cy="44" r="24" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <circle cx="44" cy="44" r="7" fill="currentColor" />
        <path
          d="M54 24v22a6 6 0 1 1-3-5.2V28l14-4v18a6 6 0 1 1-3-5.2V27.6L54 30"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <h3 className="font-display text-lg font-bold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
