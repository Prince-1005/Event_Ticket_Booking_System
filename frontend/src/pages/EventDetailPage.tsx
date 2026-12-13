import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { apiClient } from "../api/client";
import { ApiClientError, presentApiError } from "../api/errors";
import { BookingTicket } from "../components/booking/BookingTicket";
import { TicketQuantitySelector } from "../components/booking/TicketQuantitySelector";
import { EventPosterImage, EventPosterTile } from "../components/events/EventPosterTile";
import { PageTransition, useDocumentTitle } from "../components/motion/MotionPrimitives";
import { Modal } from "../components/overlays/BrutalistDialogs";
import { BrutalistButton } from "../components/primitives/BrutalistButton";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/primitives/FeedbackStates";
import { EventCategoryLabel, EventStatusStamp } from "../components/primitives/StatusStamp";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { BookingItem, EventItem } from "../types/domain";
import {
  formatINR,
  formatPosterDateParts,
  getEventAvailabilityStatus,
  isEventStarted,
} from "../utils/format";

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const stateEvent = (location.state as { event?: EventItem } | null)?.event;
  const { token, user } = useAuth();
  const { notify } = useToast();

  const [event, setEvent] = useState<EventItem | null>(stateEvent ?? null);
  const [related, setRelated] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(!stateEvent);

  const [tickets, setTickets] = useState(1);
  const [paymentConfirmed, setPaymentConfirmed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<{
    title: string;
    summary: string;
    metrics?: Array<{ label: string; value: string | number }>;
  } | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useDocumentTitle(event ? event.name : "EVENT DETAIL");

  useEffect(() => {
    if (!token || !id) return;
    setLoading(!stateEvent);
    apiClient
      .getUpcomingEvents(token)
      .then((res) => {
        const found = res.events.find((e) => e.id === id) ?? stateEvent ?? null;
        setEvent(found);
        setRelated(res.events.filter((e) => e.id !== id).slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, [token, id, stateEvent]);

  async function handleBook() {
    if (!token || !user || !event) return;
    setSubmitting(true);
    setBookingError(null);
    const total = event.ticketPrice * tickets;
    try {
      const res = await apiClient.bookTickets(
        token,
        event.id,
        {
          tickets,
          paymentConfirmed,
          paidAmount: paymentConfirmed ? total : 0,
        },
        user,
      );
      setEvent((prev) =>
        prev ? { ...prev, seatsAvailable: Math.max(0, prev.seatsAvailable - tickets) } : prev,
      );
      setConfirmedBooking(res.booking);
      notify("TICKET LOCKED", `Booking #${res.booking.id} confirmed.`, "success");
    } catch (err) {
      const friendly = presentApiError(err);
      const metrics =
        err instanceof ApiClientError && err.code === "INSUFFICIENT_SEATS"
          ? [
              { label: "AVAILABLE", value: event.seatsAvailable },
              { label: "REQUESTED", value: tickets },
            ]
          : undefined;
      setBookingError({ title: friendly.title, summary: friendly.summary, metrics });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <LoadingSkeleton count={2} />
      </div>
    );
  }

  if (!event) {
    return (
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <EmptyState
          code="404 // EVENT MISSING"
          title="EVENT NOT FOUND"
          description="This event may have been deleted or removed from upcoming listings."
          actionLabel="RETURN TO INDEX"
          onAction={() => window.history.back()}
        />
      </div>
    );
  }

  const parts = formatPosterDateParts(event.dateTime);
  const status = getEventAvailabilityStatus(event);
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const blocked = started || soldOut;

  return (
    <PageTransition>
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-28 md:pb-12 space-y-14">
        <div>
          <Link
            to="/events"
            className="inline-flex items-center gap-2 font-mono-tech text-xs font-extrabold uppercase hover:text-[var(--accent-signal)]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>BACK TO EVENT INDEX</span>
          </Link>
        </div>

        {/* Editorial Poster Composition + Sticky Booking Terminal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Monolithic Event Poster */}
          <div className="lg:col-span-7 space-y-6">
            <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-[8px_8px_0_var(--border-ink)] space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-sm font-extrabold px-2.5 py-1 bg-[var(--ink)] text-[var(--bg-primary)]">
                    {event.eventCode}
                  </span>
                  <EventCategoryLabel category={event.category} />
                </div>
                <EventStatusStamp status={status} />
              </div>

              <EventPosterImage
                eventCode={event.eventCode}
                category={event.category}
                title={event.name}
                heightClass="h-56 sm:h-72"
              />

              <div className="space-y-4">
                <h1 tabIndex={-1} className="font-display text-5xl sm:text-7xl uppercase leading-[0.88]">
                  {event.name}
                </h1>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y-2 border-[var(--border-ink)] py-4 font-mono-tech">
                  <div>
                    <div className="text-xs text-[var(--ink-muted)] font-bold">DATE</div>
                    <div className="text-sm font-extrabold uppercase">{parts.fullDate}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-muted)] font-bold">DOORS / START</div>
                    <div className="text-sm font-extrabold uppercase">{parts.time}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-muted)] font-bold">VENUE</div>
                    <div className="text-sm font-extrabold uppercase">{event.venue}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Below Poster Specification Table */}
            <section className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[5px_5px_0_var(--border-ink)] space-y-4">
              <h2 className="font-display text-3xl uppercase">ABOUT THE EVENT</h2>
              <p className="text-sm sm:text-base text-[var(--ink-muted)]">
                Presented live at <strong className="text-[var(--ink)]">{event.venue}</strong>. Ticket
                prices are snapshotted at checkout time and backed by atomic seat locking so inventory
                stays 100% deterministic under concurrent bookings.
              </p>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t-2 border-[var(--border-ink)] font-mono-tech text-xs">
                <div>
                  <dt className="text-[var(--ink-muted)] font-bold">EVENT CODE</dt>
                  <dd className="font-extrabold mt-0.5">{event.eventCode}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-muted)] font-bold">CATEGORY</dt>
                  <dd className="font-extrabold mt-0.5 uppercase">{event.category}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-muted)] font-bold">TICKET PRICE</dt>
                  <dd className="font-extrabold mt-0.5">{formatINR(event.ticketPrice)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-muted)] font-bold">SEAT AVAILABILITY</dt>
                  <dd className="font-extrabold mt-0.5">{event.seatsAvailable} REMAINING</dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Right: Sticky Desktop Ticket Quantity Terminal */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[8px_8px_0_var(--border-ink)] space-y-5">
            <div className="flex items-end justify-between border-b-2 border-[var(--border-ink)] pb-4">
              <div>
                <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
                  FROM
                </div>
                <div className="font-display text-5xl leading-none">{formatINR(event.ticketPrice)}</div>
              </div>
              <div className="text-right font-mono-tech text-xs font-extrabold uppercase">
                [ {event.seatsAvailable} SEATS AVAILABLE ]
              </div>
            </div>

            {!blocked ? (
              <TicketQuantitySelector
                quantity={tickets}
                maxAvailable={event.seatsAvailable}
                unitPrice={event.ticketPrice}
                onChange={(n) => {
                  setTickets(n);
                  setBookingError(null);
                }}
              />
            ) : (
              <div className="border-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] p-4 font-mono-tech text-xs font-extrabold uppercase">
                {started
                  ? "EVENT HAS ALREADY STARTED — BOOKING TERMINAL LOCKED."
                  : "ZERO SEATS REMAINING — WATCH INVENTORY FOR CANCELLATIONS."}
              </div>
            )}

            <label className="flex items-start gap-3 border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={paymentConfirmed}
                onChange={(e) => {
                  setPaymentConfirmed(e.target.checked);
                  setBookingError(null);
                }}
                className="mt-0.5 w-4 h-4 accent-[var(--accent-signal)]"
              />
              <span className="font-mono-tech text-xs">
                <strong className="block uppercase">PAYMENT AUTHORIZATION</strong>
                <span className="text-[var(--ink-muted)]">
                  Uncheck to preview 402 PAYMENT_REQUIRED handling.
                </span>
              </span>
            </label>

            {bookingError ? (
              <ErrorState
                title={bookingError.title}
                summary={bookingError.summary}
                metrics={bookingError.metrics}
                actionLabel="CHANGE TICKETS"
                onAction={() => {
                  setTickets(1);
                  setBookingError(null);
                }}
              />
            ) : null}

            <BrutalistButton
              variant={blocked ? "secondary" : "accent"}
              size="lg"
              fullWidth
              disabled={blocked}
              loading={submitting}
              onClick={handleBook}
            >
              <span>
                {started
                  ? "EVENT STARTED"
                  : soldOut
                    ? "SOLD OUT"
                    : `BOOK TICKETS (${formatINR(event.ticketPrice * tickets)})`}
              </span>
              {!blocked ? <ArrowRight className="w-4 h-4" aria-hidden="true" /> : null}
            </BrutalistButton>
          </aside>
        </div>

        {/* Related Events */}
        {related.length > 0 ? (
          <section className="space-y-5">
            <div className="border-b-[3px] border-[var(--border-ink)] pb-3">
              <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                RECOMMENDED DISPATCH
              </div>
              <h2 className="font-display text-4xl sm:text-5xl uppercase leading-none mt-1">
                RELATED EVENTS
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <EventPosterTile key={item.id} event={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Mobile Sticky Bottom Booking Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 md:hidden border-t-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
            {tickets} TICKET(S)
          </div>
          <div className="font-display text-3xl leading-none">
            {formatINR(event.ticketPrice * tickets)}
          </div>
        </div>
        <BrutalistButton
          variant={blocked ? "secondary" : "accent"}
          disabled={blocked}
          loading={submitting}
          onClick={handleBook}
        >
          <span>{started ? "EVENT STARTED" : soldOut ? "SOLD OUT" : "BOOK TICKETS"}</span>
          {!blocked ? <ArrowRight className="w-4 h-4" aria-hidden="true" /> : null}
        </BrutalistButton>
      </div>

      {/* Ticket Generation Confirmation Modal */}
      <Modal
        open={Boolean(confirmedBooking)}
        onClose={() => setConfirmedBooking(null)}
        title="ACCESS PASS CONFIRMED"
        codeTag="STAGE 08 // TICKET ISSUED"
      >
        {confirmedBooking ? (
          <div className="space-y-5">
            <BookingTicket booking={confirmedBooking} event={event} />
            <div className="flex flex-wrap justify-between gap-3">
              <Link to="/bookings" className="brutal-btn bg-[var(--ink)] text-[var(--bg-primary)]">
                <span>OPEN MY BOOKINGS</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <BrutalistButton variant="secondary" onClick={() => setConfirmedBooking(null)}>
                STAY ON POSTER
              </BrutalistButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageTransition>
  );
}
