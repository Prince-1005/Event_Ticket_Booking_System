import type {
  BookingItem,
  BookingWithEvent,
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload,
  User,
} from "../types/domain";
import { isPasswordStrong } from "../utils/format";
import { ApiClientError } from "./errors";

const STORAGE_KEY = "ticket00_demo_db_v1";

interface DemoDb {
  users: Array<User & { password: string }>;
  events: EventItem[];
  bookings: BookingItem[];
}

function addDaysIso(days: number, hour: number, minute: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function seedDb(): DemoDb {
  const now = new Date().toISOString();
  const events: EventItem[] = [
    {
      id: "evt-042",
      eventCode: "EVENT 042",
      name: "BRUTAL SOUND SYSTEM LIVE",
      venue: "AHMEDABAD",
      category: "concert",
      dateTime: addDaysIso(4, 19, 30),
      ticketPrice: 799,
      seatsAvailable: 127,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-007",
      eventCode: "EVENT 07",
      name: "DISTRIBUTED ARCHITECTURE SUMMIT",
      venue: "BENGALURU",
      category: "conference",
      dateTime: addDaysIso(7, 10, 0),
      ticketPrice: 1499,
      seatsAvailable: 84,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-019",
      eventCode: "EVENT 19",
      name: "CONCRETE COURT INVITATIONAL FINALS",
      venue: "MUMBAI",
      category: "sports",
      dateTime: addDaysIso(1, 18, 30),
      ticketPrice: 599,
      seatsAvailable: 9,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-024",
      eventCode: "EVENT 24",
      name: "THE IRON MONOLOGUE — PREMIERE",
      venue: "AHMEDABAD",
      category: "theatre",
      dateTime: addDaysIso(11, 20, 0),
      ticketPrice: 450,
      seatsAvailable: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-031",
      eventCode: "EVENT 31",
      name: "MODULAR NOISE & SYNTHESIS NIGHT",
      venue: "PUNE",
      category: "concert",
      dateTime: addDaysIso(16, 21, 0),
      ticketPrice: 999,
      seatsAvailable: 60,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-088",
      eventCode: "EVENT 88",
      name: "TYPOGRAPHY & POSTER DESIGN FORUM",
      venue: "NEW DELHI",
      category: "conference",
      dateTime: addDaysIso(22, 11, 0),
      ticketPrice: 1299,
      seatsAvailable: 195,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-104",
      eventCode: "EVENT 104",
      name: "INDIE ACOUSTIC ROOFTOP SESSIONS",
      venue: "HYDERABAD",
      category: "concert",
      dateTime: addDaysIso(5, 19, 0),
      ticketPrice: 399,
      seatsAvailable: 45,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-112",
      eventCode: "EVENT 112",
      name: "AI SYSTEMS & FASTAPI WORKSHOP",
      venue: "HYDERABAD",
      category: "conference",
      dateTime: addDaysIso(14, 10, 30),
      ticketPrice: 1999,
      seatsAvailable: 12,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-125",
      eventCode: "EVENT 125",
      name: "NIGHT MARATHON & RELAY CHALLENGE",
      venue: "MUMBAI",
      category: "sports",
      dateTime: addDaysIso(19, 20, 0),
      ticketPrice: 350,
      seatsAvailable: 250,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-133",
      eventCode: "EVENT 133",
      name: "SHADOW PLAYS OF RAJASTHAN",
      venue: "JAIPUR",
      category: "theatre",
      dateTime: addDaysIso(9, 18, 30),
      ticketPrice: 499,
      seatsAvailable: 38,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-141",
      eventCode: "EVENT 141",
      name: "COASTAL ELECTRONIC WEEKENDER",
      venue: "CHENNAI",
      category: "concert",
      dateTime: addDaysIso(27, 17, 30),
      ticketPrice: 2499,
      seatsAvailable: 75,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-150",
      eventCode: "EVENT 150",
      name: "PRO KABADDI EXHIBITION SHOWDOWN",
      venue: "BENGALURU",
      category: "sports",
      dateTime: addDaysIso(12, 19, 0),
      ticketPrice: 850,
      seatsAvailable: 11,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-001-past",
      eventCode: "EVENT 01",
      name: "ARCHIVE OPENING STAGE",
      venue: "MUMBAI",
      category: "theatre",
      dateTime: addDaysIso(-2, 19, 0),
      ticketPrice: 650,
      seatsAvailable: 14,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-002-past",
      eventCode: "EVENT 02",
      name: "WINTER VINYL & BASS COLLECTIVE",
      venue: "MUMBAI",
      category: "concert",
      dateTime: addDaysIso(-6, 20, 30),
      ticketPrice: 550,
      seatsAvailable: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-003-past",
      eventCode: "EVENT 03",
      name: "CLOUD NATIVE & PYTHON CONF 2026",
      venue: "BENGALURU",
      category: "conference",
      dateTime: addDaysIso(-12, 9, 30),
      ticketPrice: 1799,
      seatsAvailable: 22,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "evt-004-past",
      eventCode: "EVENT 04",
      name: "MONSOON CUP 5-A-SIDE FINALS",
      venue: "AHMEDABAD",
      category: "sports",
      dateTime: addDaysIso(-20, 18, 0),
      ticketPrice: 400,
      seatsAvailable: 6,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const users: Array<User & { password: string }> = [
    {
      id: "usr-prashant",
      name: "Prashant",
      email: "prashant@anthropic.com",
      role: "user",
      password: "FSAfweiub$242398y",
      createdAt: now,
    },
    {
      id: "usr-prakash",
      name: "Prakash",
      email: "prakash@google.com",
      role: "admin",
      password: "Admin$Password1",
      createdAt: now,
    },
  ];

  const bookings: BookingItem[] = [
    {
      id: "BK-00142",
      userId: "usr-prashant",
      eventId: "evt-042",
      tickets: 2,
      totalPrice: 1598,
      bookedAt: addDaysIso(-1, 14, 15),
      status: "confirmed",
      cancelledAt: null,
    },
    {
      id: "BK-00091",
      userId: "usr-prashant",
      eventId: "evt-001-past",
      tickets: 1,
      totalPrice: 650,
      bookedAt: addDaysIso(-6, 16, 40),
      status: "confirmed",
      cancelledAt: null,
    },
  ];

  return { users, events, bookings };
}

function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    // Fall back to fresh seed
  }
  const seeded = seedDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: DemoDb): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function toPublicUser(u: User & { password?: string }): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
  };
}

export function resetDemoDb(): void {
  saveDb(seedDb());
}

export const demoEngine = {
  register(payload: { name: string; email: string; password: string }): { user: User } {
    const db = loadDb();
    const name = payload.name.trim();
    const email = payload.email.trim().toLowerCase();
    if (!name) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "Name must not be empty." });
    }
    if (!email.includes("@")) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "Provide a valid email address." });
    }
    if (!isPasswordStrong(payload.password)) {
      throw new ApiClientError(400, {
        code: "VALIDATION_ERROR",
        message: "Password must have 8+ chars with upper, lower, digit, and special character.",
      });
    }
    if (db.users.some((u) => u.email === email)) {
      throw new ApiClientError(409, { code: "DUPLICATE_EMAIL", message: "Email is already registered." });
    }
    const created: User & { password: string } = {
      id: `usr-${Date.now()}`,
      name,
      email,
      password: payload.password,
      role: "user", // Public registration always creates 'user'
      createdAt: new Date().toISOString(),
    };
    db.users.push(created);
    saveDb(db);
    return { user: toPublicUser(created) };
  },

  login(payload: { email: string; password: string }): { token: string; user: User } {
    const db = loadDb();
    const email = payload.email.trim().toLowerCase();
    const match = db.users.find((u) => u.email === email && u.password === payload.password);
    if (!match) {
      throw new ApiClientError(401, {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }
    return {
      token: `demo-jwt-${match.id}-${Date.now()}`,
      user: toPublicUser(match),
    };
  },

  listUpcomingEvents(): { events: EventItem[] } {
    const db = loadDb();
    const now = Date.now();
    const events = db.events
      .filter((e) => new Date(e.dateTime).getTime() > now)
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    return { events };
  },

  listAllEventsForAdmin(): { events: EventItem[] } {
    const db = loadDb();
    return {
      events: [...db.events].sort(
        (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
      ),
    };
  },

  searchUpcomingEvents(filters: EventSearchFilters): { events: EventItem[] } {
    const { events } = this.listUpcomingEvents();
    const minP = filters.minPrice !== undefined && filters.minPrice !== "" ? Number(filters.minPrice) : null;
    const maxP = filters.maxPrice !== undefined && filters.maxPrice !== "" ? Number(filters.maxPrice) : null;
    if (minP !== null && maxP !== null && minP > maxP) {
      throw new ApiClientError(400, {
        code: "VALIDATION_ERROR",
        message: "Minimum price cannot exceed maximum price.",
      });
    }
    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      throw new ApiClientError(400, {
        code: "VALIDATION_ERROR",
        message: "Start date cannot be after end date.",
      });
    }

    return {
      events: events.filter((ev) => {
        if (filters.name && !ev.name.toLowerCase().includes(filters.name.trim().toLowerCase())) return false;
        if (filters.venue && !ev.venue.toLowerCase().includes(filters.venue.trim().toLowerCase())) return false;
        if (filters.category && ev.category.toLowerCase() !== filters.category.trim().toLowerCase()) return false;
        if (minP !== null && ev.ticketPrice < minP) return false;
        if (maxP !== null && ev.ticketPrice > maxP) return false;
        const evDate = ev.dateTime.slice(0, 10);
        if (filters.startDate && evDate < filters.startDate) return false;
        if (filters.endDate && evDate > filters.endDate) return false;
        return true;
      }),
    };
  },

  createEvents(payload: CreateEventPayload, user: User): { event?: EventItem; events?: EventItem[] } {
    if (user.role !== "admin") {
      throw new ApiClientError(403, { code: "FORBIDDEN", message: "Admin clearance required." });
    }
    const db = loadDb();
    const codeBase = payload.eventCode.trim().toUpperCase();
    const name = payload.name.trim();
    const venue = payload.venue.trim();
    const category = payload.category.trim().toLowerCase();
    if (!codeBase || !name || !venue || !category) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "All event text fields are required." });
    }
    if (!(payload.ticketPrice > 0) || !Number.isInteger(payload.seatsAvailable) || payload.seatsAvailable < 1) {
      throw new ApiClientError(400, {
        code: "VALIDATION_ERROR",
        message: "Ticket price must be > 0 and seats must be an integer >= 1.",
      });
    }
    const dates = payload.dateTimes ? payload.dateTimes : payload.dateTime ? [payload.dateTime] : [];
    if (dates.length === 0 || dates.some((d) => new Date(d).getTime() <= Date.now())) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "All event dates must be in the future." });
    }

    const now = new Date().toISOString();
    const created: EventItem[] = dates.map((dt, idx) => {
      const code = dates.length > 1 ? `${codeBase}-${idx + 1}` : codeBase;
      if (db.events.some((e) => e.eventCode.toUpperCase() === code)) {
        throw new ApiClientError(409, {
          code: "DUPLICATE_EVENT_CODE",
          message: `Event code "${code}" is already in use.`,
        });
      }
      return {
        id: `evt-${Date.now()}-${idx}`,
        eventCode: code,
        name: dates.length > 1 ? `${name} (DAY ${idx + 1})` : name,
        venue,
        category,
        dateTime: new Date(dt).toISOString(),
        ticketPrice: payload.ticketPrice,
        seatsAvailable: payload.seatsAvailable,
        createdAt: now,
        updatedAt: now,
      };
    });

    db.events.push(...created);
    saveDb(db);
    return payload.dateTimes ? { events: created } : { event: created[0] };
  },

  updateEvent(eventId: string, payload: UpdateEventPayload, user: User): { event: EventItem } {
    if (user.role !== "admin") {
      throw new ApiClientError(403, { code: "FORBIDDEN", message: "Admin clearance required." });
    }
    const db = loadDb();
    const idx = db.events.findIndex((e) => e.id === eventId);
    if (idx === -1) {
      throw new ApiClientError(404, { code: "EVENT_NOT_FOUND", message: "Event not found." });
    }
    const target = db.events[idx];
    const nextCode = payload.eventCode ? payload.eventCode.trim().toUpperCase() : target.eventCode;
    if (db.events.some((e) => e.id !== eventId && e.eventCode.toUpperCase() === nextCode)) {
      throw new ApiClientError(409, {
        code: "DUPLICATE_EVENT_CODE",
        message: `Event code "${nextCode}" belongs to another event.`,
      });
    }
    const nextPrice = payload.ticketPrice ?? target.ticketPrice;
    const nextSeats = payload.seatsAvailable ?? target.seatsAvailable;
    if (!(nextPrice > 0) || !Number.isInteger(nextSeats) || nextSeats < 0) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "Invalid ticket price or seat count." });
    }
    if (payload.dateTime && new Date(payload.dateTime).getTime() <= Date.now()) {
      throw new ApiClientError(400, { code: "VALIDATION_ERROR", message: "Updated dateTime must be in the future." });
    }

    const updated: EventItem = {
      ...target,
      eventCode: nextCode,
      name: payload.name ? payload.name.trim() : target.name,
      venue: payload.venue ? payload.venue.trim() : target.venue,
      category: payload.category ? payload.category.trim().toLowerCase() : target.category,
      dateTime: payload.dateTime ? new Date(payload.dateTime).toISOString() : target.dateTime,
      ticketPrice: nextPrice,
      seatsAvailable: nextSeats,
      updatedAt: new Date().toISOString(),
    };
    db.events[idx] = updated;
    saveDb(db);
    return { event: updated };
  },

  deleteEvent(eventId: string, user: User): void {
    if (user.role !== "admin") {
      throw new ApiClientError(403, { code: "FORBIDDEN", message: "Admin clearance required." });
    }
    const db = loadDb();
    const idx = db.events.findIndex((e) => e.id === eventId);
    if (idx === -1) {
      throw new ApiClientError(404, { code: "EVENT_NOT_FOUND", message: "Event not found." });
    }
    db.events.splice(idx, 1);
    saveDb(db);
  },

  addSeats(eventId: string, seats: number, user: User): { event: EventItem } {
    if (user.role !== "admin") {
      throw new ApiClientError(403, { code: "FORBIDDEN", message: "Admin clearance required." });
    }
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ApiClientError(400, { code: "INVALID_SEAT_COUNT", message: "Seats to add must be an integer >= 1." });
    }
    const db = loadDb();
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) {
      throw new ApiClientError(404, { code: "EVENT_NOT_FOUND", message: "Event not found." });
    }
    ev.seatsAvailable += seats;
    ev.updatedAt = new Date().toISOString();
    saveDb(db);
    return { event: ev };
  },

  bookTickets(
    eventId: string,
    payload: { tickets: number; paymentConfirmed?: boolean; paidAmount?: number },
    user: User,
  ): { booking: BookingItem } {
    if (!Number.isInteger(payload.tickets) || payload.tickets < 1) {
      throw new ApiClientError(400, {
        code: "INVALID_TICKET_COUNT",
        message: "Requested tickets must be a whole number >= 1.",
      });
    }
    const db = loadDb();
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) {
      throw new ApiClientError(404, { code: "EVENT_NOT_FOUND", message: "Event not found." });
    }
    if (new Date(ev.dateTime).getTime() <= Date.now()) {
      throw new ApiClientError(409, {
        code: "PAST_EVENT_NOT_BOOKABLE",
        message: "This event has already started and can no longer be booked.",
      });
    }
    if (payload.tickets > ev.seatsAvailable) {
      throw new ApiClientError(409, {
        code: "INSUFFICIENT_SEATS",
        message: `Not enough seats available. Available: ${ev.seatsAvailable}. Requested: ${payload.tickets}.`,
        details: { available: ev.seatsAvailable, requested: payload.tickets },
      });
    }
    const expectedTotal = ev.ticketPrice * payload.tickets;
    if (payload.paymentConfirmed === false || (payload.paidAmount !== undefined && payload.paidAmount < expectedTotal)) {
      throw new ApiClientError(402, {
        code: "PAYMENT_REQUIRED",
        message: "Payment confirmation is required to lock these seats.",
      });
    }

    ev.seatsAvailable -= payload.tickets;
    ev.updatedAt = new Date().toISOString();

    const booking: BookingItem = {
      id: `BK-${String(Math.floor(10000 + Math.random() * 89999))}`,
      userId: user.id,
      eventId: ev.id,
      tickets: payload.tickets,
      totalPrice: expectedTotal,
      bookedAt: new Date().toISOString(),
      status: "confirmed",
      cancelledAt: null,
    };
    db.bookings.unshift(booking);
    saveDb(db);
    return { booking };
  },

  getMyBookings(user: User): { bookings: BookingWithEvent[] } {
    const db = loadDb();
    const userBookings = db.bookings
      .filter((b) => b.userId === user.id)
      .map((b) => {
        const ev = db.events.find((e) => e.id === b.eventId);
        if (!ev) return null;
        return { ...b, event: ev };
      })
      .filter((x): x is BookingWithEvent => x !== null);
    return { bookings: userBookings };
  },

  cancelBooking(bookingId: string, user: User): { booking: BookingItem } {
    const db = loadDb();
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      throw new ApiClientError(404, { code: "BOOKING_NOT_FOUND", message: "Booking not found." });
    }
    if (booking.userId !== user.id) {
      throw new ApiClientError(403, {
        code: "BOOKING_OWNERSHIP_REQUIRED",
        message: "Only the booking owner may cancel this ticket.",
      });
    }
    if (booking.status === "cancelled") {
      throw new ApiClientError(409, {
        code: "BOOKING_ALREADY_CANCELLED",
        message: "This booking is already cancelled.",
      });
    }
    const ev = db.events.find((e) => e.id === booking.eventId);
    if (ev && new Date(ev.dateTime).getTime() <= Date.now()) {
      throw new ApiClientError(409, {
        code: "EVENT_ALREADY_STARTED",
        message: "Cannot cancel once the event has started.",
      });
    }

    booking.status = "cancelled";
    booking.cancelledAt = new Date().toISOString();
    if (ev) {
      ev.seatsAvailable += booking.tickets;
      ev.updatedAt = new Date().toISOString();
    }
    saveDb(db);
    return { booking };
  },

  getRecentBookingsForAdmin(): BookingWithEvent[] {
    const db = loadDb();
    return db.bookings
      .slice(0, 6)
      .map((b) => {
        const ev = db.events.find((e) => e.id === b.eventId);
        return ev ? { ...b, event: ev } : null;
      })
      .filter((x): x is BookingWithEvent => x !== null);
  },
};
