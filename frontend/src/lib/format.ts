const DASH = "—";

export function formatVisibility(metres: number | null | undefined): string {
  if (metres === null || metres === undefined) return DASH;
  if (metres < 1000) return `${Math.round(metres)} m`;
  const km = metres / 1000;
  return `${km >= 10 ? Math.round(km) : Number(km.toFixed(1))} km`;
}

export function formatNumber(value: number | null | undefined, unit: string, digits = 0): string {
  if (value === null || value === undefined) return DASH;
  return `${value.toFixed(digits)}${unit}`;
}

function safeDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function withZone(timeZone: string | undefined, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("en-US", timeZone ? { ...options, timeZone } : options);
  } catch {
    return new Intl.DateTimeFormat("en-US", options);
  }
}

/** "08:30 AM" in the journey's timezone. */
export function formatTime(iso: string | null | undefined, timeZone?: string): string {
  const date = safeDate(iso);
  if (!date) return DASH;
  return withZone(timeZone, { hour: "2-digit", minute: "2-digit", hour12: true }).format(date);
}

/** "Mon, 21 Dec 2026" in the journey's timezone. */
export function formatDate(iso: string | null | undefined, timeZone?: string): string {
  const date = safeDate(iso);
  if (!date) return DASH;
  const parts = withZone(timeZone, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`;
}

export function formatDateTime(iso: string | null | undefined, timeZone?: string): string {
  if (!safeDate(iso)) return DASH;
  return `${formatDate(iso, timeZone)}, ${formatTime(iso, timeZone)}`;
}

/** Calendar day key ("2026-12-21") in the given timezone. */
export function dayKey(iso: string, timeZone?: string): string {
  const date = safeDate(iso);
  if (!date) return "";
  return withZone(timeZone, { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return DASH;
  const total = Math.round(Math.abs(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function minutesBetween(fromIso: string, toIso: string): number {
  return Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000);
}

/** WMO weather interpretation codes, as used by common forecast models. */
export function weatherLabel(code: number | null | undefined): string {
  if (code === null || code === undefined) return DASH;
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45) return "Fog";
  if (code === 48) return "Depositing rime fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return `Code ${code}`;
}
