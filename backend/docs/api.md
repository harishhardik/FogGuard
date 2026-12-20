# FogGuard API v1

Use [OpenAPI JSON](../client/openapi.json) for field definitions and [generated TypeScript](../client/schema.ts) for the Vite client. The running server exposes /docs.

| Method | Path | Result |
|---|---|---|
| GET | /health | status ok, service fogguard-api, version 1.0.0 |
| GET | /locations/search?q=Delhi | results with name, display_name, latitude, longitude. Empty array when unmatched. Query length 2–100. |
| POST | /journeys/analyze | Live analysis or a structured error |
| GET | /journeys/demo | Fixed simulated weather and OSRM route with data_mode demo |

## Requests

Use scripts/event.py for a current request. The following fixed date illustrates the schema and expires.

```json
{
  "origin":{"name":"Delhi","latitude":28.6139,"longitude":77.209},
  "destination":{"name":"Agra","latitude":27.1767,"longitude":78.0081},
  "departure_time":"2026-12-21T06:00:00+05:30",
  "arrival_deadline":"2026-12-21T13:00:00+05:30",
  "travel_mode":"car",
  "timezone":"Asia/Kolkata",
  "window_hours":6,
  "interval_minutes":30
}
```

Only the locations and departure are required. Use distinct coordinates, latitude ±90, longitude ±180 and nonblank names up to 120 characters. Timestamps require an explicit offset. Deadline may be null or strictly after departure. A five-minute clock tolerance is allowed. Final matched hour must fall within 16 UTC calendar days including today. Actual coverage may be shorter. Route limits are 1,500 km and 36 hours. Window 0–12 hours, interval 15–180 minutes, maximum 25 departures. Only car is supported.

## Responses

Use recommended_candidate_id to find the matching c1, c2, … entry. A null ID with no_feasible_window means all arrivals missed the deadline. insufficient_data means no on-time trip met coverage. Keep all candidates visible. feasible describes the deadline, eligible includes coverage. Segment IDs s1, s2, … match across candidates. Display the worst_checkpoint_id and separate high and severe durations.

The output zone controls ISO timestamps. generated_at is the analysis timestamp. forecast_time is the matched forecast hour, which may be null. Weather measurements may be null. data_quality is available, partial or unavailable for the seven forecast fields. US AQI is optional. Risk levels are lower, moderate, high, severe or unknown. Never coerce null visibility or scores to zero. Preserve attribution and warnings. Pass GeoJSON directly to React Leaflet GeoJSON. Convert [longitude, latitude] to [latitude, longitude] only for Leaflet marker or Polyline positions.

Application errors use this body.

```json
{"error":{"code":"NO_ROUTE","message":"Unable to find a road route.","retryable":false}}
```

400 covers date range and invalid queries, 404 missing routes, 422 validation and route limits, 429 provider throttling, 502 rejected or malformed provider data, 503 unavailability and 504 timeouts. Platform and network failures can have other formats. Log X-Request-ID for troubleshooting.

## React and Vite

The sibling frontend uses its own client in src/services/api.ts. Its local VITE_API_BASE_URL points to http://127.0.0.1:3000. Restart Vite after environment edits. For a separate integration you can copy fogguard.ts and schema.ts together into src/api.

```ts
import { fogGuard, type Journey } from "./api/fogguard"

const api = fogGuard(import.meta.env.VITE_API_BASE_URL)
export async function loadTrip(input: Journey, signal?: AbortSignal) {
  return api.analyze(input, signal)
}
```

Clear stale selections on a new search. Surface errors in the page. Call api.demo() only after an explicit demo action and show a simulated-weather label. Use api.search(query, signal) for the location inputs.

Regenerate the client types from backend/ after changing the schema.

```powershell
.\.venv\Scripts\python scripts/schema.py
npx.cmd --yes openapi-typescript@7.10.1 client/openapi.json -o client/schema.ts --default-non-nullable false
npx.cmd --yes -p typescript@5.9.3 tsc --noEmit --strict --target ES2022 --moduleResolution bundler --module ESNext client/fogguard.ts
```

