import { motion } from "framer-motion";
import type { BookingItem, EventItem } from "../../types/domain";
import {
  formatINR,
  formatPosterDateParts,
  generateDeterministicQrCells,
} from "../../utils/format";

export interface BookingTicketProps {
  booking: BookingItem;
  event: EventItem;
}

/**
 * 8-Stage Choreographed Layered Physical Ticket Pass (Section 10):
 * 1. Background locks -> 2. Status appears -> 3. Outline draws ->
 * 4. Event details slide -> 5. Booking code prints -> 6. QR renders ->
 * 7. Stamp hits -> 8. Settles cleanly.
 */
export function BookingTicket({ booking, event }: BookingTicketProps) {
  const parts = formatPosterDateParts(event.dateTime);
  const qrCells = generateDeterministicQrCells(`${booking.id}-${event.eventCode}`, 9);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[8px_8px_0_var(--border-ink)] overflow-hidden"
    >
      {/* Top Lock & Event Code Strip */}
      <motion.div
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 0.28, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[var(--ink)] text-[var(--bg-primary)] font-mono-tech text-xs font-extrabold uppercase"
      >
        <span>{event.eventCode}</span>
        <span>BOOKING #{booking.id}</span>
      </motion.div>

      <div className="p-5 space-y-4">
        {/* Confirmation Stamp hitting paper */}
        <div className="flex items-start justify-between gap-3">
          <motion.div
            initial={{ x: -16, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.25, delay: 0.14 }}
            className="space-y-1 min-w-0"
          >
            <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
              {event.category.toUpperCase()}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl uppercase leading-none">
              {event.name}
            </h2>
          </motion.div>

          <motion.span
            initial={{ scale: 1.7, rotate: -14, opacity: 0 }}
            animate={{ scale: 1, rotate: -4, opacity: 1 }}
            transition={{ duration: 0.24, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="shrink-0 px-2.5 py-1 border-2 border-[var(--border-ink)] bg-[var(--status-success)] text-[var(--status-success-ink)] font-mono-tech text-xs font-extrabold uppercase"
          >
            [ CONFIRMED ]
          </motion.span>
        </div>

        {/* Date & Venue Block */}
        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.24, delay: 0.22 }}
          className="grid grid-cols-3 gap-3 border-y-2 border-[var(--border-ink)] py-3 font-mono-tech text-xs"
        >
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
            <div className="font-extrabold truncate">{event.venue.toUpperCase()}</div>
          </div>
        </motion.div>

        {/* Quantity & Total Snapshot */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.22, delay: 0.3 }}
          className="grid grid-cols-2 gap-4"
        >
          <div>
            <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
              TICKETS
            </div>
            <div className="font-display text-4xl leading-none mt-0.5">
              {String(booking.tickets).padStart(2, "0")}
            </div>
          </div>
          <div>
            <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
              TOTAL PAID
            </div>
            <div className="font-display text-4xl leading-none mt-0.5 text-[var(--accent-signal)]">
              {formatINR(booking.totalPrice)}
            </div>
          </div>
        </motion.div>

        {/* Perforation + Vector QR Matrix */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.26, delay: 0.36 }}
          className="ticket-perforation pt-4 flex items-center justify-between gap-4"
        >
          <div className="space-y-1 font-mono-tech text-xs">
            <div className="font-extrabold uppercase">ACCESS PASS VERIFIED</div>
            <div className="text-[var(--ink-muted)]">
              ISSUED: {formatPosterDateParts(booking.bookedAt).day}{" "}
              {formatPosterDateParts(booking.bookedAt).month} &bull; PRESENT AT GATE
            </div>
          </div>

          <div
            className="grid grid-cols-9 gap-[1.5px] p-1.5 border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] shrink-0"
            role="img"
            aria-label={`Verification code matrix for booking ${booking.id}`}
          >
            {qrCells.map((filled, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 ${filled ? "bg-[var(--ink)]" : "bg-transparent"}`}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
