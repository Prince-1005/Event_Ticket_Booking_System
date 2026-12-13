import type { DerivedEventStatus } from "../../utils/format";
import type { BookingStatus } from "../../types/domain";

export interface EventStatusStampProps {
  status: DerivedEventStatus;
}

const EVENT_STAMP_STYLES: Record<DerivedEventStatus, string> = {
  AVAILABLE: "bg-[var(--status-success)] text-[var(--status-success-ink)]",
  "LOW STOCK": "bg-[var(--status-warning)] text-[var(--status-warning-ink)]",
  "SOLD OUT": "bg-[var(--status-error)] text-[var(--status-error-ink)]",
  STARTED: "bg-[var(--bg-surface-alt)] text-[var(--ink-muted)] line-through",
};

export function EventStatusStamp({ status }: EventStatusStampProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 border-2 border-[var(--border-ink)] font-mono-tech text-xs font-extrabold uppercase tracking-wider ${EVENT_STAMP_STYLES[status]}`}
    >
      [ {status} ]
    </span>
  );
}

export interface BookingStatusStampProps {
  status: BookingStatus;
  started?: boolean;
}

export function BookingStatusStamp({ status, started = false }: BookingStatusStampProps) {
  if (status === "cancelled") {
    return (
      <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 border-2 border-[var(--border-ink)] bg-[var(--status-error)] text-[var(--status-error-ink)] font-mono-tech text-xs font-extrabold uppercase">
        [ CANCELLED ]
      </span>
    );
  }
  if (started) {
    return (
      <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 border-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] text-[var(--ink)] font-mono-tech text-xs font-extrabold uppercase">
        [ PAST / ATTENDED ]
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 border-2 border-[var(--border-ink)] bg-[var(--status-success)] text-[var(--status-success-ink)] font-mono-tech text-xs font-extrabold uppercase">
      [ UPCOMING / CONFIRMED ]
    </span>
  );
}

export function EventCategoryLabel({ category }: { category: string }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] text-[var(--ink)] font-mono-tech text-xs font-bold uppercase tracking-widest">
      {category.toUpperCase()}
    </span>
  );
}
