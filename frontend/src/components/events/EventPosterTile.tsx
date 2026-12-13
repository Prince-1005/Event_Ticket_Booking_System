import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { EventItem } from "../../types/domain";
import {
  formatINR,
  formatPosterDateParts,
  getEventAvailabilityStatus,
  isEventStarted,
} from "../../utils/format";
import { getPosterComposition } from "../../utils/posterArt";
import { BrutalistButton } from "../primitives/BrutalistButton";
import { EventCategoryLabel, EventStatusStamp } from "../primitives/StatusStamp";

export function EventPosterImage({
  eventCode,
  category,
  title,
  heightClass = "h-44",
}: {
  eventCode: string;
  category: string;
  title: string;
  heightClass?: string;
}) {
  const comp = getPosterComposition(eventCode, category);

  const bgColor =
    comp.bgVariant === "signal"
      ? "bg-[var(--accent-signal)] text-[var(--accent-signal-ink)]"
      : comp.bgVariant === "cobalt"
        ? "bg-[var(--accent-alt)] text-[var(--accent-alt-ink)]"
        : comp.bgVariant === "warning"
          ? "bg-[var(--status-warning)] text-[var(--status-warning-ink)]"
          : "bg-[var(--ink)] text-[var(--bg-primary)]";

  return (
    <div
      className={`relative overflow-hidden border-2 border-[var(--border-ink)] ${heightClass} ${bgColor} select-none`}
      aria-hidden="true"
    >
      {/* Subtle geometric poster crop layer */}
      <svg
        viewBox="0 0 400 220"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-105"
      >
        <g transform={`rotate(${comp.gridAngle} 200 110)`}>
          {Array.from({ length: comp.barsCount }).map((_, idx) => (
            <rect
              key={idx}
              x={idx * 48 - 30}
              y={-40}
              width="20"
              height="320"
              fill="currentColor"
              fillOpacity={0.14}
            />
          ))}
        </g>
        <circle
          cx={`${comp.circleOffsetX}%`}
          cy={`${comp.circleOffsetY}%`}
          r="56"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeOpacity="0.85"
        />
        <line
          x1="0"
          y1="176"
          x2="400"
          y2="132"
          stroke="currentColor"
          strokeWidth="4"
          strokeOpacity="0.7"
        />
      </svg>

      {/* Monolithic poster numeral watermark */}
      <div className="absolute inset-0 p-3 flex flex-col justify-between pointer-events-none">
        <div className="flex justify-between items-start font-mono-tech text-xs font-bold uppercase tracking-widest opacity-90">
          <span>SYS//POSTER</span>
          <span>#{comp.codeNumber}</span>
        </div>
        <div className="font-display text-6xl sm:text-7xl leading-none tracking-tight opacity-25 truncate">
          {title}
        </div>
      </div>
    </div>
  );
}

export function EventMetadata({ dateTime, venue }: { dateTime: string; venue: string }) {
  const parts = formatPosterDateParts(dateTime);
  return (
    <div className="grid grid-cols-3 gap-2 border-y-2 border-[var(--border-ink)] py-2.5 font-mono-tech text-xs transition-transform duration-200 group-hover:translate-x-1">
      <div>
        <div className="text-[var(--ink-muted)] font-bold">DATE</div>
        <div className="font-extrabold">
          {parts.weekday} {parts.day} {parts.month}
        </div>
      </div>
      <div>
        <div className="text-[var(--ink-muted)] font-bold">TIME</div>
        <div className="font-extrabold">{parts.time}</div>
      </div>
      <div className="min-w-0">
        <div className="text-[var(--ink-muted)] font-bold">VENUE</div>
        <div className="font-extrabold truncate" title={venue}>
          {venue.toUpperCase()}
        </div>
      </div>
    </div>
  );
}

export function EventPrice({ price, seatsAvailable }: { price: number; seatsAvailable: number }) {
  return (
    <div>
      <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
        FROM &bull; {seatsAvailable} SEATS LEFT
      </div>
      <div className="font-display text-3xl leading-none mt-0.5">{formatINR(price)}</div>
    </div>
  );
}

export interface EventPosterTileProps {
  event: EventItem;
  onBookClick?: (event: EventItem) => void;
  className?: string;
}

export function EventPosterTile({ event, onBookClick, className = "" }: EventPosterTileProps) {
  const status = getEventAvailabilityStatus(event);
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const blocked = started || soldOut;

  return (
    <article
      data-cursor="view"
      className={`group flex flex-col justify-between border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 shadow-[6px_6px_0_var(--border-ink)] transition-all duration-150 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[9px_9px_0_var(--border-ink)] ${className}`}
    >
      <div className="space-y-3.5">
        {/* Top Metadata Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 bg-[var(--ink)] text-[var(--bg-primary)]">
            {event.eventCode}
          </span>
          <EventCategoryLabel category={event.category} />
        </div>

        {/* Asymmetric Poster Artwork */}
        <Link
          to={`/events/${event.id}`}
          state={{ event }}
          className="block focus-visible:outline-[3px]"
          aria-label={`View poster and details for ${event.name}`}
        >
          <EventPosterImage eventCode={event.eventCode} category={event.category} title={event.name} />
        </Link>

        {/* Event Title & Stamp */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <EventStatusStamp status={status} />
          </div>
          <h3 className="font-display text-3xl sm:text-4xl leading-[0.95] tracking-tight uppercase">
            <Link
              to={`/events/${event.id}`}
              state={{ event }}
              className="hover:text-[var(--accent-signal)] transition-colors"
            >
              {event.name}
            </Link>
          </h3>
        </div>

        {/* Technical Metadata Row */}
        <EventMetadata dateTime={event.dateTime} venue={event.venue} />
      </div>

      {/* Brutalist Action Footer */}
      <div className="pt-4 mt-4 flex flex-wrap items-end justify-between gap-3">
        <EventPrice price={event.ticketPrice} seatsAvailable={event.seatsAvailable} />

        {onBookClick ? (
          <BrutalistButton
            variant={blocked ? "secondary" : "accent"}
            size="md"
            disabled={blocked}
            onClick={() => onBookClick(event)}
            aria-label={
              started
                ? `${event.name} — Event started`
                : soldOut
                  ? `${event.name} — Sold out`
                  : `Book tickets for ${event.name}`
            }
          >
            <span>{started ? "EVENT STARTED" : soldOut ? "SOLD OUT" : "BOOK"}</span>
            {!blocked ? (
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1"
                aria-hidden="true"
              />
            ) : null}
          </BrutalistButton>
        ) : (
          <Link to={`/events/${event.id}`} state={{ event }} className="brutal-btn bg-[var(--accent-signal)] text-[var(--accent-signal-ink)]">
            <span>INSPECT</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
  );
}
