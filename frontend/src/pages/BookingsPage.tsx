import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import { presentApiError } from "../api/errors";
import { BookingTicketStrip } from "../components/booking/BookingTicketStrip";
import { PageTransition, useDocumentTitle } from "../components/motion/MotionPrimitives";
import { ConfirmationPanel } from "../components/overlays/BrutalistDialogs";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/primitives/FeedbackStates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { BookingWithEvent } from "../types/domain";
import { formatINR, isEventStarted } from "../utils/format";

type BookingTab = "upcoming" | "past" | "cancelled";

export function BookingsPage() {
  useDocumentTitle("MY BOOKINGS");
  const navigate = useNavigate();
  const { token, user, logout } = useAuth();
  const { notify } = useToast();

  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<{ title: string; summary: string } | null>(null);
  const [activeTab, setActiveTab] = useState<BookingTab>("upcoming");
  const [cancelTarget, setCancelTarget] = useState<BookingWithEvent | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!token || !user) return;
    setLoading(true);
    setErrorInfo(null);
    try {
      const res = await apiClient.getMyBookings(token, user);
      setBookings(res.bookings);
    } catch (err) {
      const friendly = presentApiError(err);
      if (friendly.title.includes("SESSION EXPIRED")) {
        logout();
        return;
      }
      setErrorInfo(friendly);
    } finally {
      setLoading(false);
    }
  }, [token, user, logout]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const categorized = useMemo(() => {
    const upcoming: BookingWithEvent[] = [];
    const past: BookingWithEvent[] = [];
    const cancelled: BookingWithEvent[] = [];

    for (const b of bookings) {
      if (b.status === "cancelled") {
        cancelled.push(b);
      } else if (isEventStarted(b.event.dateTime)) {
        past.push(b);
      } else {
        upcoming.push(b);
      }
    }
    return { upcoming, past, cancelled };
  }, [bookings]);

  const currentList = categorized[activeTab];

  async function handleConfirmCancel() {
    if (!token || !user || !cancelTarget) return;
    setCancelling(true);
    try {
      const res = await apiClient.cancelBooking(token, cancelTarget.id, user);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === cancelTarget.id
            ? {
                ...item,
                status: res.booking.status,
                cancelledAt: res.booking.cancelledAt,
                event: {
                  ...item.event,
                  seatsAvailable: item.event.seatsAvailable + item.tickets,
                },
              }
            : item,
        ),
      );
      notify(
        "BOOKING CANCELLED",
        `Returned ${cancelTarget.tickets} seat(s) to ${cancelTarget.event.name}.`,
        "success",
      );
      setCancelTarget(null);
      setActiveTab("cancelled");
    } catch (err) {
      const friendly = presentApiError(err);
      setCancelTarget(null);
      notify(friendly.title, friendly.summary, "error");
      await loadBookings();
    } finally {
      setCancelling(false);
    }
  }

  const tabMeta: Array<{ key: BookingTab; label: string; count: number }> = [
    { key: "upcoming", label: "UPCOMING", count: categorized.upcoming.length },
    { key: "past", label: "PAST", count: categorized.past.length },
    { key: "cancelled", label: "CANCELLED", count: categorized.cancelled.length },
  ];

  return (
    <PageTransition>
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[3px] border-[var(--border-ink)] pb-5">
          <div>
            <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
              PASS LEDGER // RESERVATIONS
            </div>
            <h1 tabIndex={-1} className="font-display text-6xl sm:text-7xl uppercase leading-none mt-1">
              MY BOOKINGS
            </h1>
          </div>

          {/* Horizontal Single-Row Accessible Tabs */}
          <div
            role="tablist"
            aria-label="Booking categories"
            className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1"
          >
            {tabMeta.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  id={`booking-tab-${tab.key}`}
                  aria-selected={selected}
                  aria-controls={`booking-panel-${tab.key}`}
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative min-h-[44px] px-4 py-2 border-2 border-[var(--border-ink)] font-mono-tech text-xs font-extrabold uppercase tracking-wider shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--ink)] text-[var(--bg-primary)] shadow-[4px_4px_0_var(--accent-signal)]"
                      : "bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-surface-alt)]"
                  }`}
                >
                  [ {tab.label} ({tab.count}) ]
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={`booking-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`booking-tab-${activeTab}`}
        >
          {errorInfo ? (
            <ErrorState
              title={errorInfo.title}
              summary={errorInfo.summary}
              actionLabel="RETRY"
              onAction={loadBookings}
            />
          ) : loading ? (
            <LoadingSkeleton count={3} />
          ) : currentList.length === 0 ? (
            <EmptyState
              code={`BOOKINGS // ${activeTab.toUpperCase()}`}
              title={`NO ${activeTab.toUpperCase()} BOOKINGS`}
              description={
                activeTab === "upcoming"
                  ? "You have no upcoming event passes locked. Browse the live schedule to reserve seats."
                  : activeTab === "past"
                    ? "Attended event passes will appear here after their start time."
                    : "Cancelled reservations and refunded seat counts will be recorded here."
              }
              actionLabel="EXPLORE EVENTS"
              onAction={() => navigate("/events")}
            />
          ) : (
            <div className="space-y-4">
              {currentList.map((b) => (
                <BookingTicketStrip
                  key={b.id}
                  booking={b}
                  onCancelClick={(item) => setCancelTarget(item)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Deliberate Brutalist Cancellation Confirmation Dialog */}
      <ConfirmationPanel
        open={Boolean(cancelTarget)}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="CANCEL BOOKING?"
        codeTag={`PASS #${cancelTarget?.id ?? ""}`}
        description="Cancelling releases your locked seats back to public inventory immediately. Cancelled bookings cannot be reinstated."
        facts={
          cancelTarget
            ? [
                { label: "EVENT", value: cancelTarget.event.name },
                { label: "EVENT CODE", value: cancelTarget.event.eventCode },
                { label: "TICKETS", value: String(cancelTarget.tickets).padStart(2, "0") },
                { label: "TOTAL", value: formatINR(cancelTarget.totalPrice) },
              ]
            : undefined
        }
        keepLabel="KEEP BOOKING"
        confirmLabel="CANCEL BOOKING"
        loading={cancelling}
        destructive
      />
    </PageTransition>
  );
}
