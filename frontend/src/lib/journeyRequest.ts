import { addDays, format, formatISO, startOfDay } from "date-fns";

import type { JourneyRequest, LocationResult, TravelMode } from "@/types/journey";

export const WINDOW_HOURS = 6;
export const INTERVAL_MINUTES = 30;
/** Matches the backend forecast horizon (now + 16 days, truncated to UTC midnight). */
export const FORECAST_DAYS = 16;
const PAST_GRACE_MS = 5 * 60_000;

export interface PlannerValues {
  origin: LocationResult | null;
  destination: LocationResult | null;
  date: Date | null;
  departTime: string;
  arriveBy: string;
  arriveNextDay: boolean;
  mode: TravelMode;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** Local wall-clock date + "HH:mm" → Date. */
export function combineDateAndTime(date: Date, time: string, extraDays = 0): Date {
  const match = TIME_PATTERN.exec(time);
  const hours = Number(match?.[1] ?? 0);
  const minutes = Number(match?.[2] ?? 0);
  const base = addDays(date, extraDays);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, 0, 0);
}

/**
 * The arrival deadline is optional. When given it must fall after the departure:
 * either later the same day, or on the next day when "next day" is switched on.
 */
export function deadlineError(
  values: Pick<PlannerValues, "departTime" | "arriveBy" | "arriveNextDay">,
): string | null {
  if (!values.arriveBy) return null;
  if (!isValidTime(values.arriveBy)) return "Enter a valid arrival time.";
  if (!isValidTime(values.departTime)) return null;
  if (!values.arriveNextDay && values.arriveBy <= values.departTime) {
    return "The arrival deadline must be after your departure. Switch on Next day if you arrive after midnight.";
  }
  return null;
}

export function sameLocation(a: LocationResult | null, b: LocationResult | null): boolean {
  if (!a || !b) return false;
  return Math.abs(a.latitude - b.latitude) < 1e-4 && Math.abs(a.longitude - b.longitude) < 1e-4;
}

/** The exclusive UTC boundary used by the backend (`now + 16 days`, midnight UTC). */
export function forecastHorizon(now: Date = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + FORECAST_DAYS),
  );
}

/** Same half-hour-to-hour rounding the backend applies to forecast lookup times. */
export function nearestForecastHour(time: Date): Date {
  return new Date(Math.floor((time.getTime() + 30 * 60_000) / 3_600_000) * 3_600_000);
}

/** Latest local calendar date whose departure window can still start in range. */
export function latestForecastDate(now: Date = new Date()): Date {
  const cutoff = forecastHorizon(now).getTime() - (WINDOW_HOURS * 60 + 30) * 60_000;
  return startOfDay(new Date(cutoff));
}

export interface DepartureRangeIssue {
  path: "date" | "departTime";
  message: string;
}

/**
 * Mirror the backend's cheap range checks so an impossible date or an already
 * passed departure is caught in the planner instead of surfacing as an outage.
 * Arrival-time horizon checks still happen on the server once the route is known.
 */
export function departureRangeError(
  values: Pick<PlannerValues, "date" | "departTime">,
  now: Date = new Date(),
): DepartureRangeIssue | null {
  if (!values.date || !isValidTime(values.departTime)) return null;
  const departure = combineDateAndTime(values.date, values.departTime);
  if (departure.getTime() < now.getTime() - PAST_GRACE_MS) {
    if (departure.toDateString() === now.toDateString()) {
      return {
        path: "departTime",
        message:
          "That departure time has already passed today. Choose a later time or another date.",
      };
    }
    return { path: "date", message: "Choose today or a future date." };
  }
  const lastDeparture = new Date(departure.getTime() + WINDOW_HOURS * 3_600_000);
  if (nearestForecastHour(lastDeparture).getTime() >= forecastHorizon(now).getTime()) {
    return {
      path: "date",
      message: `Forecasts cover today through ${format(latestForecastDate(now), "d MMM yyyy")}. Choose a departure within that range.`,
    };
  }
  return null;
}

export function buildJourneyRequest(values: PlannerValues, timezone: string): JourneyRequest {
  if (!values.origin || !values.destination || !values.date) {
    throw new Error("Journey details are incomplete");
  }
  const departure = combineDateAndTime(values.date, values.departTime);
  const deadline = values.arriveBy
    ? combineDateAndTime(values.date, values.arriveBy, values.arriveNextDay ? 1 : 0)
    : null;
  return {
    origin: {
      name: values.origin.name,
      latitude: values.origin.latitude,
      longitude: values.origin.longitude,
    },
    destination: {
      name: values.destination.name,
      latitude: values.destination.latitude,
      longitude: values.destination.longitude,
    },
    departure_time: formatISO(departure),
    arrival_deadline: deadline ? formatISO(deadline) : null,
    travel_mode: values.mode,
    timezone,
    window_hours: WINDOW_HOURS,
    interval_minutes: INTERVAL_MINUTES,
  };
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

function wallClock(iso: string): { date: Date; time: string } | null {
  const match = WALL_CLOCK.exec(iso);
  if (!match) return null;
  const [, year, month, day, hours, minutes] = match;
  return {
    date: new Date(Number(year), Number(month) - 1, Number(day)),
    time: `${hours}:${minutes}`,
  };
}

/** Re-open a request in the planner, keeping the wall-clock times it was made with. */
export function valuesFromRequest(request: JourneyRequest): PlannerValues {
  const departure = wallClock(request.departure_time);
  const deadline = request.arrival_deadline ? wallClock(request.arrival_deadline) : null;
  const place = (p: JourneyRequest["origin"]): LocationResult => ({
    name: p.name,
    display_name: p.name,
    latitude: p.latitude,
    longitude: p.longitude,
  });
  return {
    origin: place(request.origin),
    destination: place(request.destination),
    date: departure?.date ?? null,
    departTime: departure?.time ?? "06:00",
    arriveBy: deadline?.time ?? "",
    arriveNextDay: !!deadline && !!departure && deadline.date.getTime() > departure.date.getTime(),
    mode: request.travel_mode,
  };
}
