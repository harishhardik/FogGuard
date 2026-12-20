import type { components } from "./schema"

type Models = components["schemas"]
export type Journey = Models["Journey"]
export type Analysis = Models["Analysis"]
export type Place = Models["Place"]

export class FogGuardError extends Error {
  constructor(message: string, public code: string, public retryable: boolean,
              public requestId: string | null) {
    super(message)
  }
}

export function fogGuard(baseUrl = "http://localhost:3000") {
  const base = baseUrl.replace(/\/+$/, "")
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(base + path, init)
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new FogGuardError(body?.error?.message ?? "Request failed",
        body?.error?.code ?? String(response.status),
        body?.error?.retryable ?? response.status >= 500,
        response.headers.get("x-request-id"))
    }
    return response.json() as Promise<T>
  }
  return {
    health: () => request<{status:"ok",service:string,version:string}>("/health"),
    search: (q: string, signal?: AbortSignal) =>
      request<Models["Search"]>("/locations/search?q=" + encodeURIComponent(q), {signal}),
    analyze: (trip: Journey, signal?: AbortSignal) =>
      request<Analysis>("/journeys/analyze", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify(trip), signal
      }),
    demo: () => request<Analysis>("/journeys/demo")
  }
}

