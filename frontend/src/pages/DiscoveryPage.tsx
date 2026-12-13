import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import { apiClient } from "../api/client";
import { presentApiError } from "../api/errors";
import { BookingModal } from "../components/booking/BookingModal";
import { EventPosterTile } from "../components/events/EventPosterTile";
import { PageTransition, useDocumentTitle } from "../components/motion/MotionPrimitives";
import { BottomSheet } from "../components/overlays/BrutalistDialogs";
import { BrutalistButton } from "../components/primitives/BrutalistButton";
import { BrutalistDateInput, BrutalistInput, BrutalistSelect } from "../components/primitives/BrutalistInputs";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/primitives/FeedbackStates";
import { FilterStrip } from "../components/primitives/FilterStrip";
import { useAuth } from "../context/AuthContext";
import type { EventItem, EventSearchFilters } from "../types/domain";

const CATEGORY_OPTIONS = [
  { value: "", label: "ALL" },
  { value: "concert", label: "CONCERT" },
  { value: "conference", label: "CONFERENCE" },
  { value: "sports", label: "SPORTS" },
  { value: "theatre", label: "THEATRE" },
];

const DATE_PRESETS = [
  { value: "all", label: "ALL DATES" },
  { value: "today", label: "TODAY" },
  { value: "week", label: "THIS WEEK" },
  { value: "month", label: "THIS MONTH" },
];

const PRICE_PRESETS = [
  { value: "all", label: "ALL PRICES" },
  { value: "0-500", label: "₹0 — ₹500" },
  { value: "500-1000", label: "₹500 — ₹1000" },
  { value: "1000+", label: "₹1000+" },
];

function computeDatePresetRange(preset: string): { startDate?: string; endDate?: string } {
  const now = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  if (preset === "today") {
    const today = fmt(now);
    return { startDate: today, endDate: today };
  }
  if (preset === "week") {
    const end = new Date(now.getTime() + 7 * 86_400_000);
    return { startDate: fmt(now), endDate: fmt(end) };
  }
  if (preset === "month") {
    const end = new Date(now.getTime() + 30 * 86_400_000);
    return { startDate: fmt(now), endDate: fmt(end) };
  }
  return {};
}

export function DiscoveryPage() {
  useDocumentTitle("EVENT INDEX");
  const { token, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [name, setName] = useState(() => searchParams.get("name") ?? "");
  const [venue, setVenue] = useState(() => searchParams.get("venue") ?? "");
  const [category, setCategory] = useState(() => searchParams.get("category") ?? "");
  const [startDate, setStartDate] = useState(() => searchParams.get("startDate") ?? "");
  const [endDate, setEndDate] = useState(() => searchParams.get("endDate") ?? "");
  const [minPrice, setMinPrice] = useState(() => searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get("maxPrice") ?? "");
  const [datePreset, setDatePreset] = useState("all");
  const [pricePreset, setPricePreset] = useState("all");
  const [sortBy, setSortBy] = useState<"date" | "price-asc" | "price-desc" | "seats">("date");

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<{ title: string; summary: string } | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);

  const fetchResults = useCallback(
    async (filters: EventSearchFilters) => {
      if (!token) return;
      setLoading(true);
      setErrorInfo(null);
      try {
        const hasAny = Object.values(filters).some((v) => Boolean(v && String(v).trim() !== ""));
        const res = hasAny
          ? await apiClient.searchEvents(token, filters)
          : await apiClient.getUpcomingEvents(token);
        setEvents(res.events);
      } catch (err: unknown) {
        const friendly = presentApiError(err);
        if (friendly.title.includes("SESSION EXPIRED")) {
          logout();
          return;
        }
        setErrorInfo(friendly);
      } finally {
        setLoading(false);
      }
    },
    [token, logout],
  );

  useEffect(() => {
    // Immediate fetch when no text debounce is needed; slight debounce only for typing queries
    if (!name && !venue) {
      fetchResults({ name, venue, category, startDate, endDate, minPrice, maxPrice });
      return;
    }
    const timer = window.setTimeout(() => {
      fetchResults({ name, venue, category, startDate, endDate, minPrice, maxPrice });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [name, venue, category, startDate, endDate, minPrice, maxPrice, fetchResults]);

  function handleDatePresetChange(preset: string) {
    setDatePreset(preset);
    const range = computeDatePresetRange(preset);
    setStartDate(range.startDate ?? "");
    setEndDate(range.endDate ?? "");
  }

  function handlePricePresetChange(preset: string) {
    setPricePreset(preset);
    if (preset === "0-500") {
      setMinPrice("0");
      setMaxPrice("500");
    } else if (preset === "500-1000") {
      setMinPrice("500");
      setMaxPrice("1000");
    } else if (preset === "1000+") {
      setMinPrice("1000");
      setMaxPrice("");
    } else {
      setMinPrice("");
      setMaxPrice("");
    }
  }

  function clearAllFilters() {
    setName("");
    setVenue("");
    setCategory("");
    setStartDate("");
    setEndDate("");
    setMinPrice("");
    setMaxPrice("");
    setDatePreset("all");
    setPricePreset("all");
    setSearchParams({});
  }

  function handleSubmitSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchResults({ name, venue, category, startDate, endDate, minPrice, maxPrice });
    setMobileSheetOpen(false);
  }

  const sortedEvents = useMemo(() => {
    const copy = [...events];
    if (sortBy === "price-asc") return copy.sort((a, b) => a.ticketPrice - b.ticketPrice);
    if (sortBy === "price-desc") return copy.sort((a, b) => b.ticketPrice - a.ticketPrice);
    if (sortBy === "seats") return copy.sort((a, b) => b.seatsAvailable - a.seatsAvailable);
    return copy.sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
  }, [events, sortBy]);

  const filterFormBody = (
    <form onSubmit={handleSubmitSearch} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <BrutalistInput
          label="EVENT NAME"
          fieldNumber="01 //"
          type="search"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Search title..."
        />
        <BrutalistInput
          label="VENUE"
          fieldNumber="02 //"
          type="search"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Ahmedabad, Mumbai..."
        />
        <BrutalistDateInput
          label="FROM DATE"
          fieldNumber="03 //"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setDatePreset("all");
          }}
        />
        <BrutalistDateInput
          label="TO DATE"
          fieldNumber="04 //"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setDatePreset("all");
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-end">
        <BrutalistInput
          label="MIN PRICE (₹)"
          fieldNumber="05 //"
          type="number"
          min="0"
          value={minPrice}
          onChange={(e) => {
            setMinPrice(e.target.value);
            setPricePreset("all");
          }}
          placeholder="0"
        />
        <BrutalistInput
          label="MAX PRICE (₹)"
          fieldNumber="06 //"
          type="number"
          min="0"
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPricePreset("all");
          }}
          placeholder="5000"
        />
        <BrutalistSelect
          label="SORT ORDER"
          fieldNumber="07 //"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          options={[
            { value: "date", label: "DATE: SOONEST FIRST" },
            { value: "price-asc", label: "PRICE: LOW TO HIGH" },
            { value: "price-desc", label: "PRICE: HIGH TO LOW" },
            { value: "seats", label: "MOST SEATS AVAILABLE" },
          ]}
        />
        <div className="flex gap-2">
          <BrutalistButton type="button" variant="secondary" onClick={clearAllFilters} className="flex-1">
            RESET
          </BrutalistButton>
          <BrutalistButton type="submit" variant="primary" className="flex-1">
            APPLY
          </BrutalistButton>
        </div>
      </div>
    </form>
  );

  return (
    <PageTransition>
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[3px] border-[var(--border-ink)] pb-5">
          <div>
            <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
              LIVE INVENTORY // SEARCH &amp; FILTER
            </div>
            <h1 tabIndex={-1} className="font-display text-6xl sm:text-7xl uppercase leading-none mt-1">
              EVENT INDEX
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-tech text-xs font-extrabold uppercase px-3 py-2 border-2 border-[var(--border-ink)] bg-[var(--bg-surface)]">
              {loading ? "SCANNING..." : `${sortedEvents.length} UPCOMING`}
            </span>
            <BrutalistButton
              variant="secondary"
              size="sm"
              className="md:hidden"
              onClick={() => setMobileSheetOpen(true)}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>FILTERS</span>
            </BrutalistButton>
          </div>
        </div>

        {/* Physical Filter Strips (Visible on All Viewports, scrollable on mobile) */}
        <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[6px_6px_0_var(--border-ink)] space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <FilterStrip
              label="CATEGORY"
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
            />
            <FilterStrip
              label="DATE"
              options={DATE_PRESETS}
              value={datePreset}
              onChange={handleDatePresetChange}
            />
            <FilterStrip
              label="PRICE"
              options={PRICE_PRESETS}
              value={pricePreset}
              onChange={handlePricePresetChange}
            />
          </div>

          <div role="search" className="hidden md:block pt-4 border-t-2 border-[var(--border-ink)]">
            {filterFormBody}
          </div>
        </div>

        {/* Mobile Bottom Sheet Filter Drawer */}
        <BottomSheet
          open={mobileSheetOpen}
          onClose={() => setMobileSheetOpen(false)}
          title="SEARCH & FILTERS"
        >
          <div role="search">{filterFormBody}</div>
        </BottomSheet>

        {/* Results Area */}
        {errorInfo ? (
          <ErrorState
            title={errorInfo.title}
            summary={errorInfo.summary}
            actionLabel="RESET FILTERS"
            onAction={clearAllFilters}
          />
        ) : loading ? (
          <LoadingSkeleton count={6} />
        ) : sortedEvents.length === 0 ? (
          <EmptyState
            code="INDEX // 0 RESULTS"
            title="NO UPCOMING EVENTS MATCHED"
            description="The event calendar is currently quiet for this search criteria. Clear active filters to inspect all scheduled events."
            actionLabel="EXPLORE ALL EVENTS"
            onAction={clearAllFilters}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {sortedEvents.map((ev) => (
              <EventPosterTile key={ev.id} event={ev} onBookClick={(item) => setBookingTarget(item)} />
            ))}
          </div>
        )}
      </div>

      <BookingModal
        event={bookingTarget}
        open={Boolean(bookingTarget)}
        onClose={() => setBookingTarget(null)}
        onBooked={(eventId, qty) => {
          setEvents((prev) =>
            prev.map((e) =>
              e.id === eventId ? { ...e, seatsAvailable: Math.max(0, e.seatsAvailable - qty) } : e,
            ),
          );
        }}
      />
    </PageTransition>
  );
}
