import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowRight, Search } from "lucide-react";
import { apiClient } from "../api/client";
import { demoEngine } from "../api/mockEngine";
import { BookingModal } from "../components/booking/BookingModal";
import { EventPosterTile } from "../components/events/EventPosterTile";
import {
  PageTransition,
  ParallaxLayer,
  ScrollReveal,
  useDocumentTitle,
} from "../components/motion/MotionPrimitives";
import { BrutalistButton } from "../components/primitives/BrutalistButton";
import { useAuth } from "../context/AuthContext";
import type { EventItem } from "../types/domain";
import { formatINR } from "../utils/format";

const CATEGORIES = [
  { id: "concert", label: "CONCERT", code: "CAT // 01", desc: "Live audio, synth systems, and arena sound" },
  { id: "conference", label: "CONFERENCE", code: "CAT // 02", desc: "Engineering summits, design forums, workshops" },
  { id: "sports", label: "SPORTS", code: "CAT // 03", desc: "Championship fixtures and tournament finals" },
  { id: "theatre", label: "THEATRE", code: "CAT // 04", desc: "Stage premieres, experimental performances" },
];

export function HomePage() {
  useDocumentTitle("INDEX");
  const navigate = useNavigate();
  const { token, isAuthenticated } = useAuth();
  const [heroQuery, setHeroQuery] = useState("");
  const [events, setEvents] = useState<EventItem[]>(() => demoEngine.listUpcomingEvents().events);
  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setEvents(demoEngine.listUpcomingEvents().events);
      return;
    }
    apiClient
      .getUpcomingEvents(token)
      .then((res) => setEvents(res.events))
      .catch(() => {
        // Fallback to demo showcase preview on transient network outage on public landing
        setEvents(demoEngine.listUpcomingEvents().events);
      });
  }, [isAuthenticated, token]);

  function handleHeroSearch(e: React.FormEvent) {
    e.preventDefault();
    const qs = heroQuery.trim() ? `?name=${encodeURIComponent(heroQuery.trim())}` : "";
    navigate(`/events${qs}`);
  }

  function handleBookRequest(event: EventItem) {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/events/${event.id}` } });
      return;
    }
    setBookingTarget(event);
  }

  const featured = events.slice(0, 4);
  const trending = [...events].sort((a, b) => a.seatsAvailable - b.seatsAvailable).slice(0, 3);
  const upcoming = events.slice(0, 6);

  return (
    <PageTransition>
      <div id="main-content" className="space-y-20">
        {/* SCENE 01 — 7-LAYER EDITORIAL BRUTALIST HERO */}
        <section
          aria-label="Hero poster composition"
          className="relative overflow-hidden border-b-[3px] border-[var(--border-ink)] bg-[var(--bg-primary)]"
        >
          {/* Layer 1: Architectural Background Coordinates */}
          <ParallaxLayer amplitude={2} className="absolute inset-0 pointer-events-none select-none">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 flex justify-between font-mono-tech text-xs text-[var(--ink-muted)] font-bold">
              <span>23.0225&deg; N / 72.5714&deg; E // TERMINAL_01</span>
              <span>ATOMIC BOOKING PROTOCOL</span>
            </div>
          </ParallaxLayer>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Layer 2 & 7: Monumental Typography & Hero Search CTA */}
            <div className="lg:col-span-7 space-y-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 border-2 border-[var(--border-ink)] bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] font-mono-tech text-xs font-extrabold uppercase">
                <span>LIVE TICKETING // 2026 SEASON</span>
              </div>

              <ParallaxLayer amplitude={4}>
                <h1
                  id="hero-heading"
                  tabIndex={-1}
                  className="font-display text-7xl sm:text-8xl xl:text-[116px] leading-[0.86] uppercase tracking-tight"
                >
                  EVENTS
                  <br />
                  THAT
                  <br />
                  <span className="text-[var(--accent-signal)]">MOVE</span> YOU.
                </h1>
              </ParallaxLayer>

              <p className="font-mono-tech text-sm sm:text-base text-[var(--ink-muted)] max-w-xl">
                REAL-TIME INVENTORY. ZERO HIDDEN QUEUES. LOCK VERIFIED PASSES FOR CONCERTS,
                CONFERENCES, SPORTS &amp; THEATRE.
              </p>

              {/* Integrated Hero Search Bar */}
              <div role="search">
                <form
                  onSubmit={handleHeroSearch}
                  className="flex flex-col sm:flex-row gap-3 max-w-xl"
                >
                  <label htmlFor="hero-search-input" className="visually-hidden">
                    Search upcoming events
                  </label>
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-search-input"
                      type="search"
                      value={heroQuery}
                      onChange={(e) => setHeroQuery(e.target.value)}
                      placeholder="SEARCH EVENTS, VENUES, CODES..."
                      className="brutal-input pl-10 min-h-[52px]"
                    />
                  </div>
                  <BrutalistButton type="submit" variant="primary" size="lg">
                    <span>DISCOVER</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </BrutalistButton>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 font-mono-tech text-xs">
                <a
                  href="#scene-featured"
                  className="inline-flex items-center gap-2 font-extrabold uppercase hover:text-[var(--accent-signal)]"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  <span>SCROLL TO SCHEDULE</span>
                </a>
                {!isAuthenticated ? (
                  <span className="text-[var(--ink-muted)]">
                    PREVIEWING LIVE SCHEDULE &bull;{" "}
                    <Link to="/login" className="underline font-bold text-[var(--ink)]">
                      SIGN IN TO BOOK
                    </Link>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Layers 3, 4, 5, 6: Independent Offset Poster & Ticket Fragments */}
            <div className="lg:col-span-5 relative min-h-[360px] sm:min-h-[440px] pb-12 flex items-center justify-center">
              <ParallaxLayer amplitude={8} className="w-full max-w-sm">
                <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 shadow-[10px_10px_0_var(--border-ink)]">
                  <div className="flex justify-between font-mono-tech text-xs font-extrabold pb-3 border-b-2 border-[var(--border-ink)]">
                    <span>{featured[0]?.eventCode ?? "EVENT 042"}</span>
                    <span className="text-[var(--accent-signal)] uppercase">
                      {featured[0]?.category ?? "CONCERT"}
                    </span>
                  </div>
                  <div className="py-6 space-y-2">
                    <div className="font-display text-5xl uppercase leading-none">
                      {featured[0]?.name ?? "BRUTAL SOUND SYSTEM"}
                    </div>
                    <div className="font-mono-tech text-xs font-bold text-[var(--ink-muted)]">
                      {featured[0]?.venue ?? "AHMEDABAD"} &bull;{" "}
                      {formatINR(featured[0]?.ticketPrice ?? 799)}
                    </div>
                  </div>
                  <div className="pt-3 border-t-2 border-[var(--border-ink)] flex justify-between items-center font-mono-tech text-xs font-bold">
                    <span>[ {featured[0]?.seatsAvailable ?? 127} SEATS ]</span>
                    <Link to={isAuthenticated ? "/events" : "/login"} className="underline">
                      OPEN INDEX &rarr;
                    </Link>
                  </div>
                </div>
              </ParallaxLayer>

              {/* Physical Ticket Tear Fragment positioned below card footer without occluding text */}
              <ParallaxLayer
                amplitude={15}
                className="hidden sm:block absolute bottom-0 -left-2 border-[3px] border-[var(--border-ink)] bg-[var(--status-warning)] text-[var(--status-warning-ink)] px-4 py-2.5 shadow-[5px_5px_0_var(--border-ink)] rotate-[-2deg]"
              >
                <div className="font-mono-tech text-xs font-extrabold uppercase">
                  STUB #BK-00142 // ADMIT 02
                </div>
                <div className="font-display text-2xl leading-none mt-0.5">PASS VERIFIED</div>
              </ParallaxLayer>
            </div>
          </div>
        </section>

        {/* SCENE 02 — FEATURED EVENTS (HORIZONTAL EDITORIAL SCROLL) */}
        <section id="scene-featured" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b-[3px] border-[var(--border-ink)] pb-4">
            <div>
              <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                SCENE 02 // HORIZONTAL DISPATCH
              </div>
              <h2 className="font-display text-5xl sm:text-6xl uppercase leading-none mt-1">
                FEATURED POSTERS
              </h2>
            </div>
            <Link
              to="/events"
              className="brutal-btn bg-[var(--bg-surface)] text-[var(--ink)] text-xs"
            >
              <span>FULL EVENT INDEX</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div
            data-cursor="drag"
            className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory"
          >
            {featured.map((ev) => (
              <div key={ev.id} className="min-w-[300px] sm:min-w-[360px] snap-start">
                <EventPosterTile event={ev} onBookClick={handleBookRequest} className="h-full" />
              </div>
            ))}
          </div>
        </section>

        {/* SCENE 03 — EXPLORE BY CATEGORY */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <ScrollReveal>
            <div className="border-b-[3px] border-[var(--border-ink)] pb-4">
              <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                SCENE 03 // TAXONOMY
              </div>
              <h2 className="font-display text-5xl sm:text-6xl uppercase leading-none mt-1">
                EXPLORE BY CATEGORY
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CATEGORIES.map((cat, idx) => (
              <ScrollReveal key={cat.id} delay={idx * 0.05}>
                <Link
                  to={`/events?category=${cat.id}`}
                  className="group block border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 shadow-[5px_5px_0_var(--border-ink)] hover:-translate-x-1 hover:-translate-y-1 hover:bg-[var(--ink)] hover:text-[var(--bg-primary)] transition-all duration-150 h-full"
                >
                  <div className="font-mono-tech text-xs font-bold opacity-75">{cat.code}</div>
                  <div className="font-display text-4xl uppercase mt-3 leading-none">
                    {cat.label}
                  </div>
                  <p className="text-xs font-mono-tech mt-3 opacity-85">{cat.desc}</p>
                  <div className="mt-5 font-mono-tech text-xs font-extrabold uppercase inline-flex items-center gap-1.5 text-[var(--accent-signal)]">
                    <span>FILTER {cat.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* SCENE 04 — TRENDING EVENTS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <ScrollReveal>
            <div className="border-b-[3px] border-[var(--border-ink)] pb-4">
              <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                SCENE 04 // HIGH DEMAND
              </div>
              <h2 className="font-display text-5xl sm:text-6xl uppercase leading-none mt-1">
                TRENDING &amp; LOW INVENTORY
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {trending.map((ev) => (
              <EventPosterTile key={ev.id} event={ev} onBookClick={handleBookRequest} />
            ))}
          </div>
        </section>

        {/* SCENE 05 — UPCOMING EVENTS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b-[3px] border-[var(--border-ink)] pb-4">
              <div>
                <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                  SCENE 05 // CHRONOLOGICAL FEED
                </div>
                <h2 className="font-display text-5xl sm:text-6xl uppercase leading-none mt-1">
                  UPCOMING CALENDAR
                </h2>
              </div>
              <span className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
                SORTED SOONEST FIRST
              </span>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {upcoming.map((ev) => (
              <EventPosterTile key={ev.id} event={ev} onBookClick={handleBookRequest} />
            ))}
          </div>
        </section>

        {/* SCENE 06 — FINAL CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="border-[3px] border-[var(--border-ink)] bg-[var(--ink)] text-[var(--bg-primary)] p-8 sm:p-12 shadow-[8px_8px_0_var(--accent-signal)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
                SCENE 06 // TERMINAL ACCESS
              </div>
              <h2 className="font-display text-5xl sm:text-7xl uppercase leading-[0.9]">
                READY FOR THE FRONT ROW?
              </h2>
              <p className="font-mono-tech text-xs sm:text-sm opacity-80">
                SEARCH LIVE EVENTS, LOCK SEATS ATOMICALLY, OR MANAGE SCHEDULES FROM THE ADMIN CONSOLE.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/events"
                className="brutal-btn bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] min-h-[52px] px-7"
              >
                <span>EXPLORE ALL EVENTS</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              {!isAuthenticated ? (
                <Link
                  to="/login"
                  className="brutal-btn bg-[var(--bg-surface)] text-[var(--ink)] min-h-[52px] px-7"
                >
                  ACCESS TERMINAL
                </Link>
              ) : null}
            </div>
          </div>
        </section>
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
