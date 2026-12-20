/**
 * Shared types for the FogGuard REST API contract.
 * Coordinates in GeoJSON geometries are [longitude, latitude].
 */

export type RiskLevel = "lower" | "moderate" | "high" | "severe" | "unknown";
export type TravelMode = "car" | "motorcycle" | "walking";
export type DataMode = "live" | "demo";
export type DataQuality = "available" | "partial" | "unavailable";
export type RecommendationStatus = "recommended" | "no_feasible_window" | "insufficient_data";
/** Optional: lets the backend mark a reading as measured rather than modelled. */
export type ReadingType = "forecast" | "observation";

export interface LineString {
  type: "LineString";
  coordinates: [number, number][];
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  /** Optional: travel modes the backend can analyse. Defaults to car when absent. */
  travel_modes?: TravelMode[];
}

export interface LocationResult {
  name: string;
  display_name: string;
  latitude: number;
  longitude: number;
}

export interface LocationSearchResponse {
  results: LocationResult[];
}

export interface JourneyPlace {
  name: string;
  latitude: number;
  longitude: number;
}

export interface JourneyRequest {
  origin: JourneyPlace;
  destination: JourneyPlace;
  /** ISO-8601 with UTC offset. */
  departure_time: string;
  arrival_deadline: string | null;
  travel_mode: TravelMode;
  timezone: string;
  window_hours: number;
  interval_minutes: number;
}

export interface RouteSegment {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  geometry: LineString;
  eta: string;
  visibility_m: number | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_speed_kmh: number | null;
  precipitation_probability_pct: number | null;
  weather_code: number | null;
  aqi: number | null;
  risk_score: number | null;
  risk_level: RiskLevel;
  forecast_time: string | null;
  data_quality: DataQuality;
  reading_type?: ReadingType;
}

export interface DepartureCandidate {
  id: string;
  departure_time: string;
  arrival_time: string;
  feasible: boolean;
  eligible?: boolean;
  risk_score: number | null;
  risk_level: RiskLevel;
  minimum_visibility_m: number | null;
  average_temperature_c: number | null;
  maximum_humidity_pct: number | null;
  coverage_pct: number | null;
  segments: RouteSegment[];
}

export interface Recommendation {
  summary: string;
  reasons: string[];
  score_change: number | null;
  status: RecommendationStatus;
}

export interface JourneyRoute {
  distance_km: number;
  duration_minutes: number;
  geometry: LineString;
}

export type DataSource = string | { name: string; url?: string };

export interface JourneyAnalysis {
  journey_id: string;
  generated_at: string;
  data_mode: DataMode;
  timezone: string;
  route: JourneyRoute;
  recommended_candidate_id: string | null;
  recommendation: Recommendation;
  candidates: DepartureCandidate[];
  warnings: string[];
  sources: DataSource[];
}
