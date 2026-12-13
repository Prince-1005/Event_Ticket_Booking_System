import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Edit3, Plus, Trash2 } from "lucide-react";
import { apiClient, isDemoModeEnabled } from "../api/client";
import { presentApiError } from "../api/errors";
import { demoEngine } from "../api/mockEngine";
import { EventPosterTile } from "../components/events/EventPosterTile";
import { PageTransition, useDocumentTitle } from "../components/motion/MotionPrimitives";
import { ConfirmationPanel, Modal } from "../components/overlays/BrutalistDialogs";
import { BrutalistButton } from "../components/primitives/BrutalistButton";
import { BrutalistInput, BrutalistSelect } from "../components/primitives/BrutalistInputs";
import { AdminStatBlock, EmptyState, ErrorState, LoadingSkeleton } from "../components/primitives/FeedbackStates";
import { EventStatusStamp } from "../components/primitives/StatusStamp";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { EventItem } from "../types/domain";
import {
  formatINR,
  formatPosterDateParts,
  getEventAvailabilityStatus,
  isEventStarted,
  toDatetimeLocalInput,
} from "../utils/format";

function defaultFutureIso(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  d.setHours(19, 30, 0, 0);
  return toDatetimeLocalInput(d.toISOString());
}

export function AdminDashboardPage() {
  useDocumentTitle("EVENT CONTROL CENTER");
  const { token, user, logout } = useAuth();
  const { notify } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "posters">("table");

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [cCode, setCCode] = useState("");
  const [cName, setCName] = useState("");
  const [cVenue, setCVenue] = useState("");
  const [cCategory, setCCategory] = useState("concert");
  const [cPrice, setCPrice] = useState("799");
  const [cSeats, setCSeats] = useState("100");
  const [cDates, setCDates] = useState<string[]>([defaultFutureIso(5)]);
  const [createErr, setCreateErr] = useState<{ title: string; summary: string } | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit Modal State
  const [editTarget, setEditTarget] = useState<EventItem | null>(null);
  const [eCode, setECode] = useState("");
  const [eName, setEName] = useState("");
  const [eVenue, setEVenue] = useState("");
  const [eCategory, setECategory] = useState("concert");
  const [eDate, setEDate] = useState("");
  const [ePrice, setEPrice] = useState("");
  const [editErr, setEditErr] = useState<{ title: string; summary: string } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Add Seats Modal State
  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [addCount, setAddCount] = useState("50");
  const [seatsErr, setSeatsErr] = useState<string | undefined>(undefined);
  const [addingSeats, setAddingSeats] = useState(false);

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdminEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = isDemoModeEnabled()
        ? demoEngine.listAllEventsForAdmin()
        : await apiClient.getUpcomingEvents(token);
      setEvents(res.events);
    } catch (err) {
      const friendly = presentApiError(err);
      if (friendly.title.includes("SESSION EXPIRED")) {
        logout();
        return;
      }
      notify(friendly.title, friendly.summary, "error");
    } finally {
      setLoading(false);
    }
  }, [token, logout, notify]);

  useEffect(() => {
    loadAdminEvents();
  }, [loadAdminEvents]);

  const stats = useMemo(() => {
    const upcoming = events.filter((e) => !isEventStarted(e.dateTime));
    const totalSeats = upcoming.reduce((acc, e) => acc + e.seatsAvailable, 0);
    const recentCount = isDemoModeEnabled() ? demoEngine.getRecentBookingsForAdmin().length : upcoming.length;
    return {
      totalEvents: events.length,
      upcomingEvents: upcoming.length,
      ticketsAvailable: totalSeats,
      recentActivity: recentCount,
    };
  }, [events]);

  // Create Event Submission
  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !user) return;
    setCreateErr(null);

    const price = Number(cPrice);
    const seats = Number(cSeats);
    const cleanedDates = cDates.map((d) => d.trim()).filter(Boolean);

    if (!cCode.trim() || !cName.trim() || !cVenue.trim() || !cCategory) {
      setCreateErr({ title: "MISSING FIELDS", summary: "Code, name, venue, and category are required." });
      return;
    }
    if (!(price > 0) || !Number.isInteger(seats) || seats < 1) {
      setCreateErr({
        title: "INVALID NUMERIC VALUES",
        summary: "Ticket price must exceed 0 and seats must be an integer >= 1.",
      });
      return;
    }
    if (cleanedDates.length === 0 || cleanedDates.some((d) => new Date(d).getTime() <= Date.now())) {
      setCreateErr({
        title: "INVALID DATE",
        summary: "All event dates and times must be strictly in the future.",
      });
      return;
    }

    setCreating(true);
    try {
      const isoList = cleanedDates.map((d) => new Date(d).toISOString());
      const payload =
        isoList.length === 1
          ? {
              eventCode: cCode.trim(),
              name: cName.trim(),
              venue: cVenue.trim(),
              category: cCategory,
              dateTime: isoList[0],
              ticketPrice: price,
              seatsAvailable: seats,
            }
          : {
              eventCode: cCode.trim(),
              name: cName.trim(),
              venue: cVenue.trim(),
              category: cCategory,
              dateTimes: isoList,
              ticketPrice: price,
              seatsAvailable: seats,
            };

      const res = await apiClient.createEvents(token, payload, user);
      const added = res.events ?? (res.event ? [res.event] : []);
      setEvents((prev) =>
        [...prev, ...added].sort(
          (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
        ),
      );
      setCreateOpen(false);
      setCCode("");
      setCName("");
      setCVenue("");
      setCDates([defaultFutureIso(5)]);
      notify("EVENT PUBLISHED", `Created ${added.length} event schedule(s).`, "success");
    } catch (err) {
      setCreateErr(presentApiError(err));
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(ev: EventItem) {
    setEditTarget(ev);
    setECode(ev.eventCode);
    setEName(ev.name);
    setEVenue(ev.venue);
    setECategory(ev.category);
    setEDate(toDatetimeLocalInput(ev.dateTime));
    setEPrice(String(ev.ticketPrice));
    setEditErr(null);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !user || !editTarget) return;
    setEditErr(null);
    const price = Number(ePrice);
    if (!eCode.trim() || !eName.trim() || !eVenue.trim() || !(price > 0) || !eDate) {
      setEditErr({ title: "INVALID INPUT", summary: "Verify code, name, venue, future date, and price > 0." });
      return;
    }

    setSavingEdit(true);
    try {
      const res = await apiClient.updateEvent(
        token,
        editTarget.id,
        {
          eventCode: eCode.trim(),
          name: eName.trim(),
          venue: eVenue.trim(),
          category: eCategory,
          dateTime: new Date(eDate).toISOString(),
          ticketPrice: price,
        },
        user,
      );
      setEvents((prev) => prev.map((x) => (x.id === editTarget.id ? res.event : x)));
      setEditTarget(null);
      notify("EVENT UPDATED", `Saved modifications to ${res.event.name}.`, "success");
    } catch (err) {
      setEditErr(presentApiError(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleAddSeats(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !user || !seatsTarget) return;
    const count = Number(addCount);
    if (!Number.isInteger(count) || count < 1) {
      setSeatsErr("Enter a whole number of seats >= 1.");
      return;
    }

    setAddingSeats(true);
    setSeatsErr(undefined);
    try {
      const res = await apiClient.addSeats(token, seatsTarget.id, count, user);
      setEvents((prev) => prev.map((x) => (x.id === seatsTarget.id ? res.event : x)));
      notify("INVENTORY EXPANDED", `${res.event.eventCode} now has ${res.event.seatsAvailable} seats.`, "success");
      setSeatsTarget(null);
    } catch (err) {
      const friendly = presentApiError(err);
      setSeatsErr(friendly.summary);
    } finally {
      setAddingSeats(false);
    }
  }

  async function handleConfirmDelete() {
    if (!token || !user || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.deleteEvent(token, deleteTarget.id, user);
      setEvents((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      notify("EVENT DELETED", `Removed ${deleteTarget.eventCode} permanently.`, "success");
      setDeleteTarget(null);
    } catch (err) {
      const friendly = presentApiError(err);
      notify(friendly.title, friendly.summary, "error");
    } finally {
      setDeleting(false);
    }
  }

  const parsedAdd = Number.isInteger(Number(addCount)) && Number(addCount) > 0 ? Number(addCount) : 0;
  const projectedSeatsTotal = seatsTarget ? seatsTarget.seatsAvailable + parsedAdd : 0;

  return (
    <PageTransition>
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Control Center Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-[3px] border-[var(--border-ink)] pb-5">
          <div>
            <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
              ADMINISTRATION // OPERATIONAL SUITE
            </div>
            <h1 tabIndex={-1} className="font-display text-6xl sm:text-7xl uppercase leading-none mt-1">
              EVENT CONTROL CENTER
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex border-2 border-[var(--border-ink)] bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`px-3 py-2 font-mono-tech text-xs font-bold uppercase cursor-pointer ${
                  viewMode === "table" ? "bg-[var(--ink)] text-[var(--bg-primary)]" : ""
                }`}
              >
                TABLE VIEW
              </button>
              <button
                type="button"
                onClick={() => setViewMode("posters")}
                aria-pressed={viewMode === "posters"}
                className={`px-3 py-2 font-mono-tech text-xs font-bold uppercase cursor-pointer border-l-2 border-[var(--border-ink)] ${
                  viewMode === "posters" ? "bg-[var(--ink)] text-[var(--bg-primary)]" : ""
                }`}
              >
                POSTER GRID
              </button>
            </div>

            <BrutalistButton
              variant="accent"
              onClick={() => {
                setCreateErr(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>ADD EVENT</span>
            </BrutalistButton>
          </div>
        </div>

        {/* Stat Blocks */}
        <section aria-label="Control center metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminStatBlock label="TOTAL EVENTS" value={stats.totalEvents} sublabel="ACTIVE IN SCHEDULE" />
          <AdminStatBlock
            label="UPCOMING EVENTS"
            value={stats.upcomingEvents}
            sublabel="OPEN FOR BOOKING"
            accent
          />
          <AdminStatBlock
            label="TICKETS AVAILABLE"
            value={stats.ticketsAvailable}
            sublabel="ACROSS UPCOMING"
          />
          <AdminStatBlock
            label="RECENT BOOKINGS"
            value={stats.recentActivity}
            sublabel="TERMINAL TRANSACTIONS"
          />
        </section>

        {/* Events Ledger / Poster View */}
        {loading ? (
          <LoadingSkeleton count={4} />
        ) : events.length === 0 ? (
          <EmptyState
            code="CONTROL // EMPTY"
            title="NO EVENTS IN SYSTEM"
            description="Publish an upcoming event with a unique code, future schedule, and initial seat pool."
            actionLabel="ADD FIRST EVENT"
            onAction={() => setCreateOpen(true)}
          />
        ) : viewMode === "posters" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {events.map((ev) => (
              <div key={ev.id} className="space-y-2">
                <EventPosterTile event={ev} />
                <div className="grid grid-cols-3 gap-2">
                  <BrutalistButton variant="secondary" size="sm" onClick={() => openEditModal(ev)}>
                    EDIT
                  </BrutalistButton>
                  <BrutalistButton variant="secondary" size="sm" onClick={() => { setSeatsTarget(ev); setAddCount("50"); setSeatsErr(undefined); }}>
                    ADD SEATS
                  </BrutalistButton>
                  <BrutalistButton variant="danger" size="sm" onClick={() => setDeleteTarget(ev)}>
                    DELETE
                  </BrutalistButton>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[6px_6px_0_var(--border-ink)] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <caption className="visually-hidden">Managed Events Schedule and Actions</caption>
              <thead>
                <tr className="border-b-[3px] border-[var(--border-ink)] bg-[var(--bg-surface-alt)] font-mono-tech text-xs font-extrabold uppercase">
                  <th scope="col" className="p-3.5">EVENT CODE</th>
                  <th scope="col" className="p-3.5">NAME &amp; VENUE</th>
                  <th scope="col" className="p-3.5">CATEGORY</th>
                  <th scope="col" className="p-3.5">DATE</th>
                  <th scope="col" className="p-3.5">PRICE</th>
                  <th scope="col" className="p-3.5">SEATS</th>
                  <th scope="col" className="p-3.5">STATUS</th>
                  <th scope="col" className="p-3.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => {
                  const parts = formatPosterDateParts(ev.dateTime);
                  const status = getEventAvailabilityStatus(ev);
                  return (
                    <tr
                      key={ev.id}
                      className="border-b-2 border-[var(--border-ink)] last:border-b-0 hover:bg-[var(--bg-primary)] transition-colors"
                    >
                      <td className="p-3.5 font-mono-tech text-xs font-extrabold whitespace-nowrap">
                        {ev.eventCode}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-sm uppercase">{ev.name}</div>
                        <div className="font-mono-tech text-xs text-[var(--ink-muted)]">{ev.venue}</div>
                      </td>
                      <td className="p-3.5 font-mono-tech text-xs uppercase">{ev.category}</td>
                      <td className="p-3.5 font-mono-tech text-xs whitespace-nowrap">
                        {parts.day} {parts.month} {parts.year} &bull; {parts.time}
                      </td>
                      <td className="p-3.5 font-mono-tech text-xs font-extrabold whitespace-nowrap">
                        {formatINR(ev.ticketPrice)}
                      </td>
                      <td className="p-3.5 font-mono-tech text-sm font-extrabold">{ev.seatsAvailable}</td>
                      <td className="p-3.5">
                        <EventStatusStamp status={status} />
                      </td>
                      <td className="p-3.5">
                        <div className="flex justify-end gap-2">
                          <BrutalistButton
                            variant="secondary"
                            size="sm"
                            aria-label={`Edit ${ev.name}`}
                            onClick={() => openEditModal(ev)}
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>EDIT</span>
                          </BrutalistButton>
                          <BrutalistButton
                            variant="secondary"
                            size="sm"
                            aria-label={`Add seats to ${ev.name}`}
                            onClick={() => {
                              setSeatsTarget(ev);
                              setAddCount("50");
                              setSeatsErr(undefined);
                            }}
                          >
                            <span>ADD SEATS</span>
                          </BrutalistButton>
                          <BrutalistButton
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${ev.name}`}
                            onClick={() => setDeleteTarget(ev)}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>DELETE</span>
                          </BrutalistButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADMIN CREATE EVENT MODAL */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ADD NEW EVENT"
        codeTag="ADMIN // CREATE SCHEDULE"
      >
        <form onSubmit={handleCreateEvent} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BrutalistInput
              label="EVENT CODE"
              fieldNumber="01 //"
              required
              value={cCode}
              onChange={(e) => setCCode(e.target.value)}
              placeholder="EVENT 099"
            />
            <BrutalistSelect
              label="CATEGORY"
              fieldNumber="02 //"
              value={cCategory}
              onChange={(e) => setCCategory(e.target.value)}
              options={[
                { value: "concert", label: "CONCERT" },
                { value: "conference", label: "CONFERENCE" },
                { value: "sports", label: "SPORTS" },
                { value: "theatre", label: "THEATRE" },
              ]}
            />
          </div>

          <BrutalistInput
            label="EVENT NAME"
            fieldNumber="03 //"
            required
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            placeholder="MIDNIGHT CONCRETE FESTIVAL"
          />

          <BrutalistInput
            label="VENUE"
            fieldNumber="04 //"
            required
            value={cVenue}
            onChange={(e) => setCVenue(e.target.value)}
            placeholder="AHMEDABAD"
          />

          <div className="grid grid-cols-2 gap-3">
            <BrutalistInput
              label="TICKET PRICE (₹ > 0)"
              fieldNumber="05 //"
              type="number"
              step="0.01"
              min="1"
              required
              value={cPrice}
              onChange={(e) => setCPrice(e.target.value)}
            />
            <BrutalistInput
              label="SEATS AVAILABLE (>= 1)"
              fieldNumber="06 //"
              type="number"
              step="1"
              min="1"
              required
              value={cSeats}
              onChange={(e) => setCSeats(e.target.value)}
            />
          </div>

          <div className="space-y-2 border-t-2 border-[var(--border-ink)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-xs font-bold uppercase">
                07 // FUTURE SCHEDULE DATE &amp; TIME(S)
              </span>
              <BrutalistButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCDates((prev) => [...prev, defaultFutureIso(5 + prev.length)])}
              >
                + ADD DATE
              </BrutalistButton>
            </div>
            {cDates.map((dtVal, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="datetime-local"
                  aria-label={`Schedule date ${idx + 1}`}
                  value={dtVal}
                  onChange={(e) =>
                    setCDates((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  className="brutal-input flex-1"
                  required
                />
                {cDates.length > 1 ? (
                  <BrutalistButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setCDates((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    REMOVE
                  </BrutalistButton>
                ) : null}
              </div>
            ))}
          </div>

          {createErr ? <ErrorState title={createErr.title} summary={createErr.summary} /> : null}

          <div className="flex justify-end gap-3 pt-2 border-t-2 border-[var(--border-ink)]">
            <BrutalistButton variant="secondary" onClick={() => setCreateOpen(false)}>
              CANCEL
            </BrutalistButton>
            <BrutalistButton type="submit" variant="accent" loading={creating}>
              <span>PUBLISH EVENT</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </BrutalistButton>
          </div>
        </form>
      </Modal>

      {/* ADMIN EDIT EVENT MODAL */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="EDIT EVENT"
        codeTag={editTarget?.eventCode}
      >
        <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BrutalistInput
              label="EVENT CODE"
              required
              value={eCode}
              onChange={(e) => setECode(e.target.value)}
            />
            <BrutalistSelect
              label="CATEGORY"
              value={eCategory}
              onChange={(e) => setECategory(e.target.value)}
              options={[
                { value: "concert", label: "CONCERT" },
                { value: "conference", label: "CONFERENCE" },
                { value: "sports", label: "SPORTS" },
                { value: "theatre", label: "THEATRE" },
              ]}
            />
          </div>
          <BrutalistInput
            label="EVENT NAME"
            required
            value={eName}
            onChange={(e) => setEName(e.target.value)}
          />
          <BrutalistInput
            label="VENUE"
            required
            value={eVenue}
            onChange={(e) => setEVenue(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BrutalistInput
              label="FUTURE DATE & TIME"
              type="datetime-local"
              required
              value={eDate}
              onChange={(e) => setEDate(e.target.value)}
            />
            <BrutalistInput
              label="TICKET PRICE (₹ > 0)"
              type="number"
              step="0.01"
              min="1"
              required
              value={ePrice}
              onChange={(e) => setEPrice(e.target.value)}
            />
          </div>
          {editErr ? <ErrorState title={editErr.title} summary={editErr.summary} /> : null}
          <div className="flex justify-end gap-3 pt-2 border-t-2 border-[var(--border-ink)]">
            <BrutalistButton variant="secondary" onClick={() => setEditTarget(null)}>
              CANCEL
            </BrutalistButton>
            <BrutalistButton type="submit" variant="primary" loading={savingEdit}>
              SAVE CHANGES
            </BrutalistButton>
          </div>
        </form>
      </Modal>

      {/* ADMIN ADD SEATS FOCUSED INTERACTION (Section 16) */}
      <Modal
        open={Boolean(seatsTarget)}
        onClose={() => setSeatsTarget(null)}
        title="ADD SEATS"
        codeTag={seatsTarget ? `${seatsTarget.eventCode} // ${seatsTarget.name}` : undefined}
      >
        <form onSubmit={handleAddSeats} noValidate className="space-y-5">
          <div className="grid grid-cols-2 gap-4 border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] p-4">
            <div>
              <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
                CURRENT
              </div>
              <div className="font-display text-5xl leading-none mt-1">
                {seatsTarget?.seatsAvailable ?? 0}
              </div>
            </div>
            <div>
              <div className="font-mono-tech text-xs font-bold uppercase text-[var(--accent-signal)]">
                NEW TOTAL
              </div>
              <div className="overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={projectedSeatsTotal}
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -12, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="font-display text-5xl leading-none mt-1 text-[var(--accent-signal)]"
                  >
                    {projectedSeatsTotal}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          <BrutalistInput
            label="ADD SEATS (>= 1)"
            fieldNumber="QTY //"
            type="number"
            min="1"
            step="1"
            required
            value={addCount}
            onChange={(e) => {
              setAddCount(e.target.value);
              setSeatsErr(undefined);
            }}
            error={seatsErr}
          />

          <div className="flex justify-end gap-3 pt-2 border-t-2 border-[var(--border-ink)]">
            <BrutalistButton variant="secondary" onClick={() => setSeatsTarget(null)}>
              CANCEL
            </BrutalistButton>
            <BrutalistButton type="submit" variant="accent" loading={addingSeats}>
              <span>ADD SEATS</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </BrutalistButton>
          </div>
        </form>
      </Modal>

      {/* ADMIN DELETE EVENT DESTRUCTIVE CONFIRMATION (Section 17) */}
      <ConfirmationPanel
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="DELETE EVENT?"
        codeTag={deleteTarget?.eventCode}
        description="This action cannot be undone. The event schedule and poster tile will be permanently removed."
        facts={
          deleteTarget
            ? [
                { label: "EVENT CODE", value: deleteTarget.eventCode },
                { label: "EVENT NAME", value: deleteTarget.name },
              ]
            : undefined
        }
        keepLabel="KEEP EVENT"
        confirmLabel="DELETE EVENT"
        loading={deleting}
        destructive
      />
    </PageTransition>
  );
}
