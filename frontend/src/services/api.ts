import type {
  HealthResponse,
  JourneyAnalysis,
  JourneyRequest,
  LocationSearchResponse,
} from "@/types/journey";

/** Base URL of the FogGuard REST API (separate Python service). */
export const API_BASE_URL: string = (
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ??
  (import.meta.env.DEV ? "http://localhost:3000" : "")
).replace(/\/+$/, "");

export type ApiErrorKind = "network" | "timeout" | "http" | "invalid_response";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal | undefined;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, timeoutMs = 15_000, signal } = options;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);

  try {
    const init: RequestInit = {
      method,
      signal: controller.signal,
      headers: { Accept: "application/json" },
    };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers = { Accept: "application/json", "Content-Type": "application/json" };
    }
    const response = await fetch(`${API_BASE_URL}${path}`, init);
    if (!response.ok) {
      let detail = "";
      try {
        const payload: unknown = await response.json();
        if (payload && typeof payload === "object") {
          const record = payload as Record<string, unknown>;
          const message = record["message"] ?? record["detail"] ?? record["error"];
          if (typeof message === "string") detail = message;
          else if (
            message &&
            typeof message === "object" &&
            "message" in message &&
            typeof message.message === "string"
          )
            detail = message.message;
        }
      } catch {
        // The error body is optional.
      }
      throw new ApiError(
        "http",
        detail || `The analysis service responded with status ${response.status}.`,
        response.status,
      );
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError("invalid_response", "The analysis service returned an unreadable reply.");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (timedOut) {
      throw new ApiError("timeout", "The analysis service took too long to respond.");
    }
    if (signal?.aborted) throw error;
    throw new ApiError("network", "The analysis service could not be reached.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function assertAnalysis(
  value: JourneyAnalysis,
  expected: JourneyAnalysis["data_mode"],
): JourneyAnalysis {
  const ok =
    value !== null &&
    typeof value === "object" &&
    value.data_mode === expected &&
    Array.isArray(value.candidates) &&
    typeof value.route === "object" &&
    value.route !== null &&
    typeof value.recommendation === "object" &&
    value.recommendation !== null;
  if (!ok) {
    throw new ApiError("invalid_response", "The analysis service returned an incomplete reply.");
  }
  return {
    ...value,
    warnings: Array.isArray(value.warnings) ? value.warnings : [],
    sources: Array.isArray(value.sources) ? value.sources : [],
  };
}

/** GET /health */
export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>("/health", { timeoutMs: 5_000, signal });
}

/** GET /locations/search?q= */
export function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<LocationSearchResponse> {
  return request<LocationSearchResponse>(`/locations/search?q=${encodeURIComponent(query)}`, {
    timeoutMs: 8_000,
    signal,
  });
}

/** POST /journeys/analyze */
export async function analyzeJourney(
  payload: JourneyRequest,
  signal?: AbortSignal,
): Promise<JourneyAnalysis> {
  const result = await request<JourneyAnalysis>("/journeys/analyze", {
    method: "POST",
    body: payload,
    timeoutMs: 45_000,
    signal,
  });
  return assertAnalysis(result, "live");
}

/** GET /journeys/demo — same structure as an analysis, with data_mode "demo". */
export async function getDemoJourney(signal?: AbortSignal): Promise<JourneyAnalysis> {
  const result = await request<JourneyAnalysis>("/journeys/demo", { timeoutMs: 6_000, signal });
  return assertAnalysis(result, "demo");
}
