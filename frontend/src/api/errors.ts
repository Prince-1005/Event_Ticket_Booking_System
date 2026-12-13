import type { ApiErrorPayload } from "../types/domain";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export interface FriendlyErrorPresentation {
  title: string;
  summary: string;
  actionLabel?: string;
}

const CODE_PRESENTATION_MAP: Record<string, FriendlyErrorPresentation> = {
  VALIDATION_ERROR: {
    title: "INVALID INPUT DATA",
    summary: "Please check highlighted fields and correct invalid values.",
  },
  INVALID_TICKET_COUNT: {
    title: "INVALID TICKET QUANTITY",
    summary: "Ticket quantity must be a whole number of at least 1.",
    actionLabel: "ADJUST QUANTITY",
  },
  INVALID_SEAT_COUNT: {
    title: "INVALID SEAT COUNT",
    summary: "Seat addition count must be a whole integer greater than 0.",
  },
  UNAUTHORIZED: {
    title: "SESSION EXPIRED OR MISSING",
    summary: "Authenticate with a valid pass to continue.",
    actionLabel: "GO TO LOGIN",
  },
  INVALID_CREDENTIALS: {
    title: "ACCESS DENIED",
    summary: "The email or password entered does not match any account.",
  },
  PAYMENT_REQUIRED: {
    title: "PAYMENT REQUIRED",
    summary: "Complete payment authorization before locking seats.",
    actionLabel: "REVIEW PAYMENT",
  },
  FORBIDDEN: {
    title: "ADMIN CLEARANCE REQUIRED",
    summary: "This action is restricted to administrator accounts.",
  },
  BOOKING_OWNERSHIP_REQUIRED: {
    title: "OWNERSHIP MISMATCH",
    summary: "Only the booking holder can modify or cancel this ticket.",
  },
  EVENT_NOT_FOUND: {
    title: "EVENT NOT FOUND",
    summary: "This event may have been removed from the schedule.",
    actionLabel: "EXPLORE EVENTS",
  },
  BOOKING_NOT_FOUND: {
    title: "BOOKING NOT FOUND",
    summary: "We could not locate that ticket record.",
  },
  DUPLICATE_EMAIL: {
    title: "EMAIL ALREADY REGISTERED",
    summary: "An account already exists with this email address. Try signing in.",
    actionLabel: "SIGN IN INSTEAD",
  },
  DUPLICATE_EVENT_CODE: {
    title: "DUPLICATE EVENT CODE",
    summary: "Each event requires a unique event code across the schedule.",
  },
  INSUFFICIENT_SEATS: {
    title: "BOOKING FAILED",
    summary: "Not enough seats remain to fulfill the requested ticket count.",
    actionLabel: "CHANGE TICKETS",
  },
  PAST_EVENT_NOT_BOOKABLE: {
    title: "EVENT ALREADY STARTED",
    summary: "Ticket booking closes once an event passes its start time.",
  },
  EVENT_ALREADY_STARTED: {
    title: "CANCELLATION WINDOW CLOSED",
    summary: "Tickets cannot be cancelled once the event has started.",
  },
  BOOKING_ALREADY_CANCELLED: {
    title: "ALREADY CANCELLED",
    summary: "This booking has already been cancelled and its seats restored.",
  },
  NETWORK_UNAVAILABLE: {
    title: "API TERMINAL UNREACHABLE",
    summary: "Could not reach the backend server. Start FastAPI or switch to Demo Mode.",
  },
};

export function presentApiError(err: unknown): FriendlyErrorPresentation {
  if (err instanceof ApiClientError) {
    const mapped = CODE_PRESENTATION_MAP[err.code];
    if (mapped) {
      return {
        ...mapped,
        summary: err.message && err.code !== "INTERNAL_ERROR" ? err.message : mapped.summary,
      };
    }
    return {
      title: "REQUEST REJECTED",
      summary: "We could not complete your request right now. Please review inputs and retry.",
    };
  }
  return {
    title: "UNEXPECTED INTERRUPT",
    summary: "Something interrupted this operation. No changes were saved.",
  };
}
