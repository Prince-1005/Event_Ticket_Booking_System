import { AlertTriangle, ArrowRight } from "lucide-react";
import { BrutalistButton } from "./BrutalistButton";

export function LoadingSkeleton({ count = 6 }: { count?: number }) {
  return (
    <>
      <p className="visually-hidden" role="status">
        Loading events
      </p>
      <div
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
        aria-busy="true"
        aria-hidden="true"
      >
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 shadow-[5px_5px_0_var(--border-ink)] space-y-4"
          >
            <div className="flex justify-between">
              <div className="h-5 w-24 skeleton-block skeleton-shimmer" />
              <div className="h-5 w-20 skeleton-block skeleton-shimmer" />
            </div>
            <div className="h-36 w-full border-2 border-[var(--border-ink)] skeleton-block skeleton-shimmer" />
            <div className="space-y-2">
              <div className="h-7 w-4/5 skeleton-block skeleton-shimmer" />
              <div className="h-4 w-1/2 skeleton-block skeleton-shimmer" />
            </div>
            <div className="pt-3 border-t-2 border-[var(--border-ink)] flex justify-between items-center">
              <div className="h-6 w-20 skeleton-block skeleton-shimmer" />
              <div className="h-10 w-28 skeleton-block skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export interface EmptyStateProps {
  code?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  code = "EMPTY // 00",
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-8 sm:p-12 shadow-[6px_6px_0_var(--border-ink)] space-y-4">
      <div className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[var(--accent-signal)]">
        {code}
      </div>
      <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-tight">{title}</h2>
      <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-xl">{description}</p>
      {actionLabel && onAction ? (
        <div className="pt-2">
          <BrutalistButton variant="primary" onClick={onAction}>
            <span>{actionLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </BrutalistButton>
        </div>
      ) : null}
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  summary: string;
  metrics?: Array<{ label: string; value: string | number }>;
  actionLabel?: string;
  onAction?: () => void;
}

export function ErrorState({ title, summary, metrics, actionLabel, onAction }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 shadow-[5px_5px_0_var(--status-error)] space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 border-2 border-[var(--border-ink)] bg-[var(--status-error)] text-[var(--status-error-ink)] shrink-0">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1 min-w-0">
          <h3 className="font-display text-2xl tracking-wide uppercase text-[var(--status-error)]">
            {title}
          </h3>
          <p className="text-sm font-medium text-[var(--ink)]">{summary}</p>
        </div>
      </div>

      {metrics && metrics.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t-2 border-[var(--border-ink)]">
          {metrics.map((m) => (
            <div key={m.label}>
              <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
                {m.label}
              </div>
              <div className="font-mono-tech text-lg font-extrabold">{m.value}</div>
            </div>
          ))}
        </div>
      ) : null}

      {actionLabel && onAction ? (
        <div className="pt-1">
          <BrutalistButton variant="secondary" size="sm" onClick={onAction}>
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </BrutalistButton>
        </div>
      ) : null}
    </div>
  );
}

export function AdminStatBlock({
  label,
  value,
  sublabel,
  accent = false,
}: {
  label: string;
  value: string | number;
  sublabel: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`border-2 border-[var(--border-ink)] p-4 shadow-[4px_4px_0_var(--border-ink)] ${
        accent ? "bg-[var(--accent-signal)] text-[var(--accent-signal-ink)]" : "bg-[var(--bg-surface)]"
      }`}
    >
      <div className="font-mono-tech text-xs font-bold uppercase tracking-wider opacity-85">
        {label}
      </div>
      <div className="font-display text-4xl sm:text-5xl mt-1 leading-none">{value}</div>
      <div className="font-mono-tech text-xs mt-2 opacity-85">{sublabel}</div>
    </div>
  );
}
