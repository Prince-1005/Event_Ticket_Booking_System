import type {
  BookingItem,
  BookingWithEvent,
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload,
  User,
} from "../types/domain";
import { ApiClientError } from "./errors";
import { demoEngine } from "./mockEngine";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
const DEMO_FLAG_KEY = "ticket00_demo_mode";

export function isDemoModeEnabled(): boolean {
  return localStorage.getItem(DEMO_FLAG_KEY) === "true";
}

export function setDemoModeEnabled(enabled: boolean): void {
  localStorage.setItem(DEMO_FLAG_KEY, enabled ? "true" : "false");
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string> | undefined),
  };
  if (rest.body && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: finalHeaders,
    });
  } catch {
    throw new ApiClientError(0, {
      code: "NETWORK_UNAVAILABLE",
      message: "Backend server unreachable. Verify FastAPI is running or activate Demo Mode.",
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errPayload = data?.error ?? {
      code: response.status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR",
      message: "Request could not be completed.",
    };
    throw new ApiClientError(response.status, errPayload);
  }
  return data as T;
}

export const apiClient = {
  async register(payload: { name: string; email: string; password: string }): Promise<{ user: User }> {
    if (isDemoModeEnabled()) return demoEngine.register(payload);
    return requestJson<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async login(payload: { email: string; password: string }): Promise<{ token: string; user: User }> {
    if (isDemoModeEnabled()) return demoEngine.login(payload);
    return requestJson<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getUpcomingEvents(token: string): Promise<{ events: EventItem[] }> {
    if (isDemoModeEnabled()) return demoEngine.listUpcomingEvents();
    return requestJson<{ events: EventItem[] }>("/api/events", { token });
  },

  async searchEvents(token: string, filters: EventSearchFilters): Promise<{ events: EventItem[] }> {
    if (isDemoModeEnabled()) return demoEngine.searchUpcomingEvents(filters);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== "") {
        params.set(k, String(v).trim());
      }
    });
    const qs = params.toString();
    return requestJson<{ events: EventItem[] }>(`/api/events/search${qs ? `?${qs}` : ""}`, { token });
  },

  async createEvents(
    token: string,
    payload: CreateEventPayload,
    currentUser: User,
  ): Promise<{ event?: EventItem; events?: EventItem[] }> {
    if (isDemoModeEnabled()) return demoEngine.createEvents(payload, currentUser);
    return requestJson<{ event?: EventItem; events?: EventItem[] }>("/api/events", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },

  async updateEvent(
    token: string,
    eventId: string,
    payload: UpdateEventPayload,
    currentUser: User,
  ): Promise<{ event: EventItem }> {
    if (isDemoModeEnabled()) return demoEngine.updateEvent(eventId, payload, currentUser);
    return requestJson<{ event: EventItem }>(`/api/events/${eventId}`, {
      method: "PUT",
      token,
      body: JSON.stringify(payload),
    });
  },

  async deleteEvent(token: string, eventId: string, currentUser: User): Promise<void> {
    if (isDemoModeEnabled()) {
      demoEngine.deleteEvent(eventId, currentUser);
      return;
    }
    await requestJson<void>(`/api/events/${eventId}`, {
      method: "DELETE",
      token,
    });
  },

  async addSeats(
    token: string,
    eventId: string,
    seats: number,
    currentUser: User,
  ): Promise<{ event: EventItem }> {
    if (isDemoModeEnabled()) return demoEngine.addSeats(eventId, seats, currentUser);
    return requestJson<{ event: EventItem }>(`/api/events/${eventId}/add-seats`, {
      method: "POST",
      token,
      body: JSON.stringify({ seats }),
    });
  },

  async bookTickets(
    token: string,
    eventId: string,
    payload: { tickets: number; paymentConfirmed?: boolean; paidAmount?: number },
    currentUser: User,
  ): Promise<{ booking: BookingItem }> {
    if (isDemoModeEnabled()) return demoEngine.bookTickets(eventId, payload, currentUser);
    return requestJson<{ booking: BookingItem }>(`/api/events/${eventId}/book`, {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },

  async getMyBookings(token: string, currentUser: User): Promise<{ bookings: BookingWithEvent[] }> {
    if (isDemoModeEnabled()) return demoEngine.getMyBookings(currentUser);
    return requestJson<{ bookings: BookingWithEvent[] }>("/api/bookings/me", { token });
  },

  async cancelBooking(
    token: string,
    bookingId: string,
    currentUser: User,
  ): Promise<{ booking: BookingItem }> {
    if (isDemoModeEnabled()) return demoEngine.cancelBooking(bookingId, currentUser);
    return requestJson<{ booking: BookingItem }>(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
      token,
    });
  },
};
