# FogGuard | Intelligent Winter Journey Planner

**See beyond the fog.** Compare departure times using the visibility expected along your route when you reach each stretch of road.

[Winter Hacks 2026](https://www.wemakedevs.org/aws/winter) · **Team Deploy Or Die** · [GitHub](https://github.com/harishhardik/FogGuard)

[Try the demo](#try-the-demo) · [How it works](#how-it-works) · [AWS architecture](#aws-architecture) · [API](#api) · [Testing](#testing)

## The problem

A driver leaving Delhi at 6 AM may reach a fog-prone stretch two hours later. A forecast for Delhi at 6 AM tells the driver little about visibility on that stretch at 8 AM. Waiting for fog to clear can help, but the driver may also have a deadline.

FogGuard lets travellers compare those trade-offs. Each departure has its own checkpoint arrival times, visibility estimates and arrival time at the destination. The map highlights the stretches that deserve attention even when the overall score looks favourable.

## Project status

| Component | Availability |
| --- | --- |
| Web app | The [frontend](frontend/) includes an interactive sample journey, map, comparison tools and a typed REST client. |
| Python analysis | The separate contribution packages contain the visibility scoring module and 11 unit tests. Copy their backend and docs folders into the repository root to run them. |
| Live journey service | Requires a separately running API. The routing, forecast and optimization workflow below specifies the intended integration. |
| AWS | The target design uses AWS SAM, API Gateway and Lambda. The reviewed frontend branch does not include a deployment template or a verified cloud endpoint. |

## Try the demo

Install [Bun](https://bun.sh/) and Git. Run the following in a terminal.

```bash
git clone https://github.com/harishhardik/FogGuard.git
cd FogGuard/frontend
bun install
bun run dev
```

Open the local address printed by Vite. Select the **Delhi → Agra** demo. The built-in journey uses fixed sample forecasts and requires no live analysis service. Map tiles require internet access.

1. Start with **6 AM** and inspect the colour-coded road segments. Select a checkpoint to see its expected arrival time and visibility.
2. Move the departure slider. Compare the map, minimum visibility, overall score and estimated arrival across **11 departure options and 8 checkpoints**.
3. Check the **1 PM** deadline. With an illustrative travel time of 3 hours 15 minutes, a 9:30 AM departure arrives at 12:45 PM. A 10 AM departure misses the deadline by 15 minutes.
4. Open the recommendation to see what changed and how much time remains before the deadline.

The demo uses [fixed inputs](frontend/src/data/demoJourney.ts). Live request failures are surfaced separately. A sample journey should always carry the **Demo data** label.

## Features

| Screen | What you can do |
| --- | --- |
| Plan Journey · `/` | Enter your origin, destination, date, departure time and optional arrival deadline. Location search requires the API. |
| Journey · `/journey` | Explore route segments, weather readings, departure comparisons, forecast coverage and the recommended window. |
| Saved Trips · `/history` | Revisit saved journey inputs. Recalculate before travelling because forecasts change. |
| How It Works · `/methodology` | Review risk categories, data interpretation and forecast limitations. |

## How it works

### From road geometry to departure options

The full live workflow is designed to work as follows.

1. **Resolve locations.** Search for places through [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api). Let the traveller confirm the correct match.
2. **Build the route.** Request road geometry, distance and travel durations from an [OSRM](https://project-osrm.org/) routing service. Preserve road geometry when splitting the journey into checkpoints.
3. **Estimate checkpoint times.** Add each leg's travel duration to the previous arrival time. A 30-minute leg followed by a 45-minute leg puts the second checkpoint 75 minutes after departure.
4. **Collect forecasts.** Batch checkpoint coordinates and fetch hourly visibility, temperature, humidity, wind and precipitation probability from [Open-Meteo](https://open-meteo.com/en/docs). Reuse the forecast data when comparing departure times.
5. **Score each option.** Match the expected arrival at each checkpoint to a forecast. Show unavailable readings explicitly.
6. **Recommend a window.** Filter out missed deadlines and inadequate coverage. Compare remaining scores and favour earlier departures when conditions are similar. Explain the choice using the actual differences in visibility, score and arrival time.

The demo selects the earliest feasible option in the lower risk band, then falls back to the first feasible option. The Python calculation below evaluates one departure at a time. A live optimizer must compare the results across departures.

### Python visibility scoring

The standalone module, `backend/app/services/fog_analysis.py`, accepts ordered legs with durations in minutes and timezone-aware visibility forecasts in metres. It chooses the closest forecast within 30 minutes of each checkpoint arrival. Ties favour the earlier reading.

| Visibility (m) | 0 | 100 | 200 | 500 | 1,000 | 2,000 | 5,000 | 10,000+ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Score | 100 | 95 | 85 | 65 | 45 | 25 | 10 | 0 |

Between anchors, the module interpolates linearly. Zero visibility is a valid measurement. Missing visibility is unknown.

**Journey score** = 45% × duration-weighted mean score + 35% × worst score + 20% × percentage of covered travel time scoring 50 or more.

If less than 90% of travel time has visibility data, the module returns an unknown journey score. The frontend demo uses a simpler equal blend of the segment mean and maximum. Scores from the two implementations can differ.

| Score | Category |
| --- | --- |
| 0–24 | Lower |
| 25–49 | Moderate |
| 50–74 | High |
| 75–100 | Severe |
| Missing | Unknown |

These experimental scores are planning indicators. They do not measure accident probability or certify road safety. Forecasts can miss local fog, and traffic can change arrival times. Follow official advisories, closures and actual road conditions.

### Run a sample calculation

After adding the Python module, run this example from the repository root with Python 3.10 or newer. It uses synthetic readings and only the standard library.

```python
from datetime import datetime, timedelta
from backend.app.services.fog_analysis import analyze

start = datetime.fromisoformat("2026-12-21T06:00:00+05:30")
legs = [{
    "name": "First exit",
    "minutes": 30,
    "forecast": {
        start + timedelta(minutes=30): 100,
        start + timedelta(minutes=90): 5000,
    },
}]
for departure in (start, start + timedelta(hours=1)):
    result = analyze(departure, legs)
    print(result["departure_time"], result["risk_score"], result["risk_level"])
```

## AWS architecture

The proposed deployment keeps the client independent of the Python computation. The browser calls one API. Lambda coordinates external services and runs the analysis.

```mermaid
flowchart TD
    UI[React web app] -->|HTTPS| API[Amazon API Gateway]
    API --> L[AWS Lambda with FastAPI and Mangum]
    L --> G[Open-Meteo geocoding]
    L --> R[OSRM road routing]
    L --> W[Open-Meteo forecasts]
    L --> E[Python scoring and departure comparison]
    E --> L
    L --> C[Amazon CloudWatch logs]
```

- **AWS SAM** defines the function, HTTP routes and configuration in a template and supports local Lambda testing.
- **API Gateway** exposes the REST endpoints and allows the frontend origin through CORS.
- **Lambda** runs the Python handler. A Mangum adapter connects API Gateway events to FastAPI.
- **CloudWatch** can record timings and provider failures. Avoid logging precise journey coordinates.

### Live service setup

The following commands apply once the backend includes `requirements.txt`, the FastAPI app at `app.main:app`, a Lambda handler and `template.yaml`. The standalone scoring module alone does not start an HTTP server.

From the repository root in Windows PowerShell, use Python 3.12 for the planned service.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 3000
```

For local Lambda testing, stop Uvicorn first. Install AWS SAM CLI, start Docker and run these commands from the backend directory.

```powershell
sam validate
sam build
sam local start-api --port 3000
```

In another terminal, check the service.

```powershell
Invoke-RestMethod http://localhost:3000/health
```

For cloud deployment, review the template, IAM permissions and potential costs before running `sam deploy --guided`. Use the resulting API base URL in the frontend. Only claim a deployment after verifying the endpoint.

## API

Set the following in `frontend/.env` and restart Vite. The value is visible to the browser. Keep credentials out of it.

```dotenv
VITE_API_BASE_URL=http://localhost:3000
```

See the [API client](frontend/src/services/api.ts) and [journey types](frontend/src/types/journey.ts) for the frontend contract.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Connection status and optional supported travel modes |
| GET | `/locations/search?q=Delhi` | Place names and coordinates |
| POST | `/journeys/analyze` | Route geometry, departure candidates, segment forecasts and recommendation |
| GET | `/journeys/demo` | Labelled sample analysis |

Example request for a car journey. Set the dates within the provider's forecast window when testing live data.

```json
{
  "origin": {"name": "Delhi", "latitude": 28.6139, "longitude": 77.2090},
  "destination": {"name": "Agra", "latitude": 27.1767, "longitude": 78.0081},
  "departure_time": "2026-12-21T06:00:00+05:30",
  "arrival_deadline": "2026-12-21T13:00:00+05:30",
  "travel_mode": "car",
  "timezone": "Asia/Kolkata",
  "window_hours": 6,
  "interval_minutes": 30
}
```

Use ISO 8601 timestamps with offsets and GeoJSON coordinates in longitude, latitude order. A recommendation can return `recommended`, `no_feasible_window` or `insufficient_data`. Preserve null measurements in the UI.

## Testing

Run frontend checks from the frontend directory.

```bash
bun run test
bun run lint
bun run build
```

After adding both Python packages, run the unit suite from the repository root.

```bash
python -m unittest discover -s backend/tests -v
```

The 11 Python tests cover interpolation, score ordering, category boundaries, midnight rollover, duration weighting, stale and missing readings, coverage thresholds, invalid routes, timezone validation and departure changes. They do not exercise external APIs or AWS.

Before recording a live demo, verify a successful analysis, an impossible deadline, a missing forecast and a disconnected backend. Show the actual AWS execution path used for the submission.

## Technology

| Layer | Tools |
| --- | --- |
| Interface | React 19, TypeScript, TanStack Start, Vite, Tailwind CSS, shadcn/ui |
| Maps and charts | React Leaflet, OpenStreetMap tiles, Recharts |
| Data and forms | TanStack Query, React Hook Form, Zod |
| Analysis | Python standard library, unittest |
| Target service | FastAPI, Mangum, AWS SAM, Lambda, API Gateway |

## Team Deploy Or Die

- HARISH S T — Team lead
- HARIHARAN M
- AJAY THIRAVIYA DOSS J
- KISHOR M

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The live design uses OSRM and Open-Meteo. Review provider attribution and usage terms before public deployment.

**AI-assisted development** — ChatGPT helped draft the project specification, sample Python analysis, tests and documentation. The project workflow also includes Lovable for frontend design and Codex for backend development.
