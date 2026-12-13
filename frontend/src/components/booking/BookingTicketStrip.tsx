import { Link } from "react-router-dom";
import type { BookingWithEvent } from "../../types/domain";
import { formatINR, formatPosterDateParts, isEventStarted } from "../../utils/format";
import { BrutalistButton } from "../primitives/BrutalistButton";
import { BookingStatusStamp, EventCategoryLabel } from "../primitives/StatusStamp";

export interface BookingTicketStripProps {
  booking: BookingWithEvent;
  onCancelClick: (booking: BookingWithEvent) => void;
}

/**
 * Derived directly from EventPosterTile visual grammar so My Bookings
 * maintains one unified brutalist ticket design language (Section 11).
 */
export function BookingTicketStrip({ booking, onCancelClick }: BookingTicketStripProps) {
  const started = isEventStarted(booking.event.dateTime);
  const parts = formatPosterDateParts(booking.event.dateTime);
  const bookedParts = formatPosterDateParts(booking.bookedAt);
  const cancellable = booking.status === "confirmed" && !started;

  return (
    <article
      className={`border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[5px_5px_0_var(--border-ink)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 ${
        booking.status === "cancelled" ? "opacity-80" : ""
      }`}
    >
      {/* Top technical header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] font-mono-tech text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold px-2 py-0.5 bg-[var(--ink)] text-[var(--bg-primary)]">
            {booking.event.eventCode}
          </span>
          <span className="font-bold">BOOKING #{booking.id}</span>
          <EventCategoryLabel category={booking.event.category} />
        </div>
        <BookingStatusStamp status={booking.status} started={started} />
      </div>

      {/* Main Ticket Strip Content */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2.5 min-w-0 flex-1">
          <h2 className="font-display text-3xl sm:text-4xl uppercase leading-none">
            <Link
              to={`/events/${booking.event.id}`}
              state={{ event: booking.event }}
              className="hover:text-[var(--accent-signal)] transition-colors"
            >
              {booking.event.name}
            </Link>
          </h2>

          <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono-tech text-xs">
            <span>
              <strong className="text-[var(--ink-muted)]">DATE:</strong> {parts.weekday} {parts.day}{" "}
              {parts.month} {parts.year}
            </span>
            <span>
              <strong className="text-[var(--ink-muted)]">TIME:</strong> {parts.time}
            </span>
            <span>
              <strong className="text-[var(--ink-muted)]">VENUE:</strong>{" "}
              {booking.event.venue.toUpperCase()}
            </span>
            <span>
              <strong className="text-[var(--ink-muted)]">BOOKED:</strong> {bookedParts.day}{" "}
              {bookedParts.month} {bookedParts.time}
            </span>
          </div>
        </div>

        {/* Perforated Stub Summary + Action */}
        <div className="pt-3 lg:pt-0 lg:pl-5 border-t-2 lg:border-t-0 lg:border-l-2 border-dashed border-[var(--border-ink)] flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 shrink-0">
          <div>
            <div className="font-mono-tech text-xs font-bold text-[var(--ink-muted)] uppercase">
              TICKETS: {String(booking.tickets).padStart(2, "0")}
            </div>
            <div className="font-display text-3xl sm:text-4xl leading-none">
              {formatINR(booking.totalPrice)}
            </div>
          </div>

          {cancellable ? (
            <BrutalistButton
              variant="danger"
              size="sm"
              onClick={() => onCancelClick(booking)}
              aria-label={`Cancel booking ${booking.id} for ${booking.event.name}`}
            >
              CANCEL BOOKING
            </BrutalistButton>
          ) : booking.status === "cancelled" ? (
            <span className="font-mono-tech text-xs font-extrabold uppercase px-3 py-2 border-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] text-[var(--ink-muted)]">
              [ CANCELLED ]
            </span>
          ) : (
            <span className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
              EVENT STARTED
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
