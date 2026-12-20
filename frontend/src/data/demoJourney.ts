/**
 * Deterministic sample dataset for demo mode (Delhi → Agra).
 * Nothing here is a real forecast: every value is derived from the fixed
 * parameters below so the same numbers appear on every load.
 */
import { riskLevelFromScore } from "@/lib/risk";
import type {
  DepartureCandidate,
  JourneyAnalysis,
  JourneyRequest,
  LineString,
  RouteSegment,
} from "@/types/journey";

const DAY = "2026-12-21";
const OFFSET = "+05:30";
const TIMEZONE = "Asia/Kolkata";
const DURATION_MIN = 195;
const DEADLINE_MIN = 13 * 60;
const ORIGINAL_DEPARTURE_MIN = 6 * 60;

function isoAt(minutesOfDay: number): string {
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  return `${DAY}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00${OFFSET}`;
}

function clock(minutesOfDay: number): string {
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(display).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

/** Simplified control points along the Yamuna Expressway corridor, [lng, lat]. */
const CONTROL: [number, number][] = [
  [77.209, 28.6139],
  [77.242, 28.5935],
  [77.285, 28.576],
  [77.326, 28.57],
  [77.372, 28.54],
  [77.435, 28.502],
  [77.504, 28.467],
  [77.533, 28.405],
  [77.556, 28.315],
  [77.572, 28.215],
  [77.598, 28.125],
  [77.63, 28.045],
  [77.665, 27.94],
  [77.705, 27.82],
  [77.745, 27.69],
  [77.78, 27.59],
  [77.82, 27.5],
  [77.87, 27.405],
  [77.925, 27.315],
  [77.97, 27.245],
  [77.995, 27.205],
  [78.0081, 27.1767],
];

const SUBDIVISIONS = 6;

function round5(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

/** Catmull-Rom interpolation so the sample route follows a smooth, road-like line. */
function buildRoute(): [number, number][] {
  const points: [number, number][] = [];
  const at = (index: number): [number, number] =>
    CONTROL[Math.min(CONTROL.length - 1, Math.max(0, index))] ?? [0, 0];
  for (let i = 0; i < CONTROL.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < SUBDIVISIONS; step += 1) {
      const t = step / SUBDIVISIONS;
      const t2 = t * t;
      const t3 = t2 * t;
      const axis = (k: 0 | 1) =>
        0.5 *
        (2 * p1[k] +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      points.push([round5(axis(0)), round5(axis(1))]);
    }
  }
  points.push(at(CONTROL.length - 1));
  return points;
}

const ROUTE_POINTS = buildRoute();

function haversineKm(a: [number, number], b: [number, number]): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

const DISTANCE_KM =
  Math.round(
    ROUTE_POINTS.reduce((sum, point, index) => {
      const previous = ROUTE_POINTS[index - 1];
      return previous ? sum + haversineKm(previous, point) : sum;
    }, 0) * 10,
  ) / 10;

interface Checkpoint {
  name: string;
  /** Index into CONTROL where the checkpoint sits. */
  control: number;
  /** Minutes after departure when the traveller reaches it. */
  offsetMin: number;
  /** Sample fog profile: visibility stays at `fogVisibility` until `clearStart`, then lifts. */
  fogVisibility: number;
  clearStart: number;
  clearEnd: number;
  clearVisibility: number;
  temperatureBias: number;
  aqi: number | null;
}

const CHECKPOINTS: Checkpoint[] = [
  {
    name: "Delhi",
    control: 0,
    offsetMin: 0,
    fogVisibility: 650,
    clearStart: 405,
    clearEnd: 555,
    clearVisibility: 3200,
    temperatureBias: 1.2,
    aqi: 312,
  },
  {
    name: "Noida",
    control: 3,
    offsetMin: 25,
    fogVisibility: 380,
    clearStart: 420,
    clearEnd: 570,
    clearVisibility: 3000,
    temperatureBias: 0.8,
    aqi: 286,
  },
  {
    name: "Greater Noida",
    control: 6,
    offsetMin: 50,
    fogVisibility: 120,
    clearStart: 450,
    clearEnd: 600,
    clearVisibility: 2600,
    temperatureBias: 0,
    aqi: null,
  },
  {
    name: "Jewar",
    control: 9,
    offsetMin: 80,
    fogVisibility: 150,
    clearStart: 465,
    clearEnd: 615,
    clearVisibility: 2400,
    temperatureBias: -0.6,
    aqi: null,
  },
  {
    name: "Tappal",
    control: 11,
    offsetMin: 105,
    fogVisibility: 220,
    clearStart: 480,
    clearEnd: 630,
    clearVisibility: 2600,
    temperatureBias: -0.8,
    aqi: null,
  },
  {
    name: "Vrindavan",
    control: 14,
    offsetMin: 135,
    fogVisibility: 320,
    clearStart: 495,
    clearEnd: 630,
    clearVisibility: 2800,
    temperatureBias: -0.3,
    aqi: null,
  },
  {
    name: "Mathura",
    control: 16,
    offsetMin: 155,
    fogVisibility: 400,
    clearStart: 495,
    clearEnd: 645,
    clearVisibility: 3000,
    temperatureBias: 0.2,
    aqi: 198,
  },
  {
    name: "Agra",
    control: 19,
    offsetMin: 180,
    fogVisibility: 700,
    clearStart: 480,
    clearEnd: 660,
    clearVisibility: 4000,
    temperatureBias: 0.6,
    aqi: 174,
  },
];

function smoothstep(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function visibilityAt(checkpoint: Checkpoint, minutesOfDay: number): number {
  const progress = smoothstep(
    (minutesOfDay - checkpoint.clearStart) / (checkpoint.clearEnd - checkpoint.clearStart),
  );
  const logVisibility =
    Math.log(checkpoint.fogVisibility) +
    (Math.log(checkpoint.clearVisibility) - Math.log(checkpoint.fogVisibility)) * progress;
  return Math.round(Math.exp(logVisibility) / 10) * 10;
}

/** 50 m → 100, 500 m → 50, 5 km and above → 0 (logarithmic in visibility). */
function scoreFromVisibility(visibility: number): number {
  const score = 100 * (1 - Math.log10(visibility / 50) / 2);
  return Math.round(Math.min(100, Math.max(0, score)));
}

function segmentGeometry(index: number): LineString {
  const checkpoint = CHECKPOINTS[index];
  const next = CHECKPOINTS[index + 1];
  const start = (checkpoint?.control ?? 0) * SUBDIVISIONS;
  const end = next ? next.control * SUBDIVISIONS : ROUTE_POINTS.length - 1;
  return { type: "LineString", coordinates: ROUTE_POINTS.slice(start, end + 1) };
}

/** One sample gap so the "missing forecast" state is visible in the demo. */
const MISSING = { candidate: 10, checkpoint: 4 };

function buildSegment(
  checkpoint: Checkpoint,
  index: number,
  candidateIndex: number,
  departureMin: number,
): RouteSegment {
  const etaMin = departureMin + checkpoint.offsetMin;
  const position = CONTROL[checkpoint.control] ?? [0, 0];
  const base = {
    id: `s${index + 1}`,
    name: checkpoint.name,
    latitude: position[1],
    longitude: position[0],
    geometry: segmentGeometry(index),
    eta: isoAt(etaMin),
  };

  if (candidateIndex === MISSING.candidate && index === MISSING.checkpoint) {
    return {
      ...base,
      visibility_m: null,
      temperature_c: null,
      humidity_pct: null,
      wind_speed_kmh: null,
      precipitation_probability_pct: null,
      weather_code: null,
      aqi: null,
      risk_score: null,
      risk_level: "unknown",
      forecast_time: null,
      data_quality: "unavailable",
    };
  }

  const visibility = visibilityAt(checkpoint, etaMin);
  const warming = smoothstep((etaMin - 390) / 450);
  const temperature = Math.round((7.5 + checkpoint.temperatureBias + 10.5 * warming) * 10) / 10;
  const humidity = Math.round(
    Math.min(99, Math.max(55, 101 - 13 * Math.log10(visibility / 80) - 6 * warming)),
  );
  const riskScore = scoreFromVisibility(visibility);

  return {
    ...base,
    visibility_m: visibility,
    temperature_c: temperature,
    humidity_pct: humidity,
    wind_speed_kmh: Math.round(4 + (index % 3) + 5 * warming),
    precipitation_probability_pct: visibility < 200 ? 10 : visibility < 600 ? 5 : 0,
    weather_code: visibility < 1000 ? 45 : visibility < 2000 ? 3 : visibility < 3500 ? 2 : 1,
    aqi: checkpoint.aqi,
    risk_score: riskScore,
    risk_level: riskLevelFromScore(riskScore),
    forecast_time: isoAt(Math.floor(etaMin / 60) * 60),
    data_quality: "available",
    reading_type: "forecast",
  };
}

function buildCandidate(candidateIndex: number): DepartureCandidate {
  const departureMin = ORIGINAL_DEPARTURE_MIN + candidateIndex * 30;
  const arrivalMin = departureMin + DURATION_MIN;
  const segments = CHECKPOINTS.map((checkpoint, index) =>
    buildSegment(checkpoint, index, candidateIndex, departureMin),
  );
  const scored = segments.filter((segment) => segment.risk_score !== null);
  const scores = scored.map((segment) => segment.risk_score ?? 0);
  const mean = scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length);
  const riskScore = Math.round(0.5 * mean + 0.5 * Math.max(...scores));
  const temperatures = scored.map((segment) => segment.temperature_c ?? 0);

  return {
    id: `c${candidateIndex + 1}`,
    departure_time: isoAt(departureMin),
    arrival_time: isoAt(arrivalMin),
    feasible: arrivalMin <= DEADLINE_MIN,
    risk_score: riskScore,
    risk_level: riskLevelFromScore(riskScore),
    minimum_visibility_m: Math.min(...scored.map((segment) => segment.visibility_m ?? Infinity)),
    average_temperature_c:
      Math.round(
        (temperatures.reduce((sum, value) => sum + value, 0) / Math.max(1, temperatures.length)) *
          10,
      ) / 10,
    maximum_humidity_pct: Math.max(...scored.map((segment) => segment.humidity_pct ?? 0)),
    coverage_pct: Math.round((scored.length / segments.length) * 100),
    segments,
  };
}

const CANDIDATES: DepartureCandidate[] = Array.from({ length: 11 }, (_, index) =>
  buildCandidate(index),
);

function describeVisibility(metres: number | null): string {
  if (metres === null) return "unknown";
  return metres < 1000 ? `${metres} m` : `${Number((metres / 1000).toFixed(1))} km`;
}

function affected(candidate: DepartureCandidate): number {
  return candidate.segments.filter(
    (segment) => segment.risk_level === "high" || segment.risk_level === "severe",
  ).length;
}

const original = CANDIDATES[0];
const recommended =
  CANDIDATES.find((candidate) => candidate.feasible && candidate.risk_level === "lower") ??
  CANDIDATES.find((candidate) => candidate.feasible) ??
  CANDIDATES[0];

if (!original || !recommended) {
  throw new Error("Demo dataset is empty");
}

const recommendedIndex = CANDIDATES.indexOf(recommended);
const recommendedDepartureMin = ORIGINAL_DEPARTURE_MIN + recommendedIndex * 30;
const recommendedArrivalMin = recommendedDepartureMin + DURATION_MIN;
const marginMin = DEADLINE_MIN - recommendedArrivalMin;

export const DEMO_REQUEST: JourneyRequest = {
  origin: { name: "Delhi", latitude: 28.6139, longitude: 77.209 },
  destination: { name: "Agra", latitude: 27.1767, longitude: 78.0081 },
  departure_time: isoAt(ORIGINAL_DEPARTURE_MIN),
  arrival_deadline: isoAt(DEADLINE_MIN),
  travel_mode: "car",
  timezone: TIMEZONE,
  window_hours: 5,
  interval_minutes: 30,
};

export const DEMO_JOURNEY: JourneyAnalysis = {
  journey_id: "demo-delhi-agra",
  generated_at: "2026-12-20T18:30:00+05:30",
  data_mode: "demo",
  timezone: TIMEZONE,
  route: {
    distance_km: DISTANCE_KM,
    duration_minutes: DURATION_MIN,
    geometry: { type: "LineString", coordinates: ROUTE_POINTS },
  },
  recommended_candidate_id: recommended.id,
  recommendation: {
    summary: `Better visibility is forecast along your route after ${clock(recommendedDepartureMin).replace(/^0/, "")}.`,
    reasons: [
      `Minimum forecast visibility rises from ${describeVisibility(original.minimum_visibility_m)} for a ${clock(ORIGINAL_DEPARTURE_MIN)} departure to ${describeVisibility(recommended.minimum_visibility_m)} at ${clock(recommendedDepartureMin)}.`,
      `Segments in the High or Severe category drop from ${affected(original)} to ${affected(recommended)}.`,
      `The estimated ${clock(recommendedArrivalMin)} arrival is ${Math.floor(marginMin / 60)} h ${marginMin % 60} min ahead of the ${clock(DEADLINE_MIN)} deadline.`,
      `Sample forecast coverage is ${recommended.coverage_pct}% for this window. Fog onset and clearance times are uncertain and can shift by an hour or more.`,
    ],
    score_change: (original.risk_score ?? 0) - (recommended.risk_score ?? 0),
    status: "recommended",
  },
  candidates: CANDIDATES,
  warnings: [
    "Dense fog is forecast between Greater Noida and Jewar for departures before 07:30 AM.",
  ],
  sources: ["Sample dataset bundled with FogGuard — not a live forecast"],
};
