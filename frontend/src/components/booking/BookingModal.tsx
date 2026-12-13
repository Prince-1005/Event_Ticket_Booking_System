import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { apiClient } from "../../api/client";
import { ApiClientError, presentApiError } from "../../api/errors";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import type { BookingItem, EventItem } from "../../types/domain";
import { formatINR, isEventStarted } from "../../utils/format";
import { BookingTicket } from "./BookingTicket";
import { TicketQuantitySelector } from "./TicketQuantitySelector";
import { Modal } from "../overlays/BrutalistDialogs";
import { BrutalistButton } from "../primitives/BrutalistButton";
import { ErrorState } from "../primitives/FeedbackStates";
import { EventStatusStamp } from "../primitives/StatusStamp";

export interface BookingModalProps {
  event: EventItem | null;
  open: boolean;
  onClose: () => void;
  onBooked: (updatedEventId: string, ticketsBooked: number, booking: BookingItem) => void;
}

export function BookingModal({ event, open, onClose, onBooked }: BookingModalProps) {
  const { token, user } = useAuth();
  const { notify } = useToast();
  const [tickets, setTickets] = useState(1);
  const [paymentConfirmed, setPaymentConfirmed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{
    title: string;
    summary: string;
    metrics?: Array<{ label: string; value: string | number }>;
  } | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    if (open) {
      setTickets(1);
      setPaymentConfirmed(true);
      setErrorInfo(null);
      setConfirmedBooking(null);
      setSubmitting(false);
    }
  }, [open, event?.id]);

  if (!event) return null;

  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const blocked = started || soldOut;
  const totalAmount = event.ticketPrice * tickets;

  async function handleConfirmBooking() {
    if (!token || !user || !event) return;
    setSubmitting(true);
    setErrorInfo(null);

    try {
      const res = await apiClient.bookTickets(
        token,
        event.id,
        {
          tickets,
          paymentConfirmed,
          paidAmount: paymentConfirmed ? totalAmount : 0,
        },
        user,
      );
      setConfirmedBooking(res.booking);
      onBooked(event.id, tickets, res.booking);
      notify("TICKET LOCKED", `Reserved ${tickets} ticket(s) for ${event.name}.`, "success");
    } catch (err) {
      const friendly = presentApiError(err);
      const metrics =
        err instanceof ApiClientError && err.code === "INSUFFICIENT_SEATS"
          ? [
              { label: "AVAILABLE", value: event.seatsAvailable },
              { label: "REQUESTED", value: tickets },
            ]
          : undefined;
      setErrorInfo({ title: friendly.title, summary: friendly.summary, metrics });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={confirmedBooking ? "TICKET ISSUED" : event.name}
      codeTag={confirmedBooking ? "CONFIRMATION // LOCKED" : `${event.eventCode} // BOOKING TERMINAL`}
      subtitle={confirmedBooking ? undefined : `${event.venue.toUpperCase()} • ${formatINR(event.ticketPrice)} PER TICKET`}
    >
      {confirmedBooking ? (
        <div className="space-y-5">
          <BookingTicket booking={confirmedBooking} event={event} />
          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Link
              to="/bookings"
              onClick={onClose}
              className="brutal-btn bg-[var(--ink)] text-[var(--bg-primary)]"
            >
              <span>VIEW MY BOOKINGS</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <BrutalistButton variant="secondary" onClick={onClose}>
              DONE
            </BrutalistButton>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <EventStatusStamp
              status={started ? "STARTED" : soldOut ? "SOLD OUT" : event.seatsAvailable <= 15 ? "LOW STOCK" : "AVAILABLE"}
            />
            <span className="font-mono-tech text-xs text-[var(--ink-muted)] font-bold">
              INSTANT ATOMIC RESERVATION
            </span>
          </div>

          {!blocked ? (
            <TicketQuantitySelector
              quantity={tickets}
              maxAvailable={event.seatsAvailable}
              unitPrice={event.ticketPrice}
              onChange={(n) => {
                setTickets(n);
                setErrorInfo(null);
              }}
            />
          ) : null}

          <label className="flex items-start gap-3 border-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={paymentConfirmed}
              onChange={(e) => {
                setPaymentConfirmed(e.target.checked);
                setErrorInfo(null);
              }}
              className="mt-0.5 w-4 h-4 accent-[var(--accent-signal)]"
            />
            <span className="font-mono-tech text-xs leading-snug">
              <strong className="block uppercase">AUTHORIZE PAYMENT ({formatINR(totalAmount)})</strong>
              <span className="text-[var(--ink-muted)]">
                Uncheck to test 402 PAYMENT_REQUIRED protection.
              </span>
            </span>
          </label>

          {errorInfo ? (
            <ErrorState
              title={errorInfo.title}
              summary={errorInfo.summary}
              metrics={errorInfo.metrics}
            />
          ) : null}

          <div className="flex flex-wrap justify-end gap-3 pt-3 border-t-2 border-[var(--border-ink)]">
            <BrutalistButton variant="secondary" onClick={onClose} disabled={submitting}>
              CANCEL
            </BrutalistButton>
            <BrutalistButton
              variant="accent"
              disabled={blocked}
              loading={submitting}
              onClick={handleConfirmBooking}
            >
              <span>
                {started
                  ? "EVENT STARTED"
                  : soldOut
                    ? "SOLD OUT"
                    : `CONTINUE & PAY ${formatINR(totalAmount)}`}
              </span>
              {!blocked ? <ArrowRight className="w-4 h-4" aria-hidden="true" /> : null}
            </BrutalistButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
