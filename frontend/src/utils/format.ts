import type { EventItem } from "../types/domain";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return INR_FORMATTER.format(amount);
}

export function formatPosterDateParts(isoString: string): {
  weekday: string;
  day: string;
  month: string;
  year: string;
  time: string;
  fullDate: string;
} {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return {
      weekday: "TBD",
      day: "--",
      month: "---",
      year: "----",
      time: "--:--",
      fullDate: "Date TBD",
    };
  }

  return {
    weekday: d.toLocaleDateString("en-IN", { weekday: "short" }).toUpperCase(),
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
    year: String(d.getFullYear()),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).toUpperCase(),
    fullDate: d.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };
}

export function isEventStarted(isoString: string, nowMs = Date.now()): boolean {
  return new Date(isoString).getTime() <= nowMs;
}

export type DerivedEventStatus = "AVAILABLE" | "LOW STOCK" | "SOLD OUT" | "STARTED";

export function getEventAvailabilityStatus(event: Pick<EventItem, "seatsAvailable" | "dateTime">): DerivedEventStatus {
  if (isEventStarted(event.dateTime)) return "STARTED";
  if (event.seatsAvailable <= 0) return "SOLD OUT";
  if (event.seatsAvailable <= 15) return "LOW STOCK";
  return "AVAILABLE";
}

export function toDatetimeLocalInput(isoString: string): string {
  const d = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function passwordPolicyStatus(pw: string) {
  return {
    minLength: pw.length >= 8,
    uppercase: /[A-Z]/.test(pw),
    lowercase: /[a-z]/.test(pw),
    digit: /\d/.test(pw),
    special: /[^A-Za-z0-9\s]/.test(pw),
  };
}

export function isPasswordStrong(pw: string): boolean {
  const status = passwordPolicyStatus(pw);
  return Object.values(status).every(Boolean);
}

export function generateDeterministicQrCells(seedText: string, size = 9): boolean[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: boolean[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      // Corner finder markers
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= size - 3;
      const inBottomLeft = r >= size - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = r >= size - 3 ? r - (size - 3) : r;
        const lc = c >= size - 3 ? c - (size - 3) : c;
        cells.push(lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1));
      } else {
        hash ^= (r * 31 + c * 17) | 0;
        hash = Math.imul(hash, 16777619);
        cells.push((hash >>> 24) % 2 === 0);
      }
    }
  }
  return cells;
}
