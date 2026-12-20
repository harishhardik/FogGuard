# FogGuard · Intelligent Winter Journey Planner

**When should you leave Delhi to reach Agra by 1 PM if morning fog is clearing?** FogGuard compares visibility along the road at the time you expect to reach each checkpoint. Change your departure time to see which stretches improve and how much time you have left before your deadline.

**Team Deploy Or Die** · [AWS Winter Hacks 2026](https://www.wemakedevs.org/aws/winter) · [Repository](https://github.com/harishhardik/FogGuard)

[Quick start](#quick-start) · [Demo](#delhi-to-agra) · [Scoring](#scoring) · [AWS](#aws-architecture) · [API](#api) · [Testing](#testing) · [Troubleshooting](#troubleshooting)

## Quick start

The built-in demo works without AWS credentials or a running Python service. Install [Bun](https://bun.sh/) and Git, then run the following commands.

```bash
git clone https://github.com/harishhardik/FogGuard.git
cd FogGuard/frontend
bun install
bun run dev
```

Open the local URL printed by Vite and choose the Delhi → Agra demo. Map tiles require an internet connection. Look for the **Demo data** label. If live analysis fails, you can retry or open the demo.

## Delhi to Agra

The [frontend sample](frontend/src/data/demoJourney.ts) compares **11 departures across 8 checkpoints**. Each trip takes 3 hours 15 minutes. All times below are IST and all visibility readings are simulated.

| Leave | Arrive | Minimum visibility | Score (0–100) | Deadline margin |
| --- | --- | ---: | ---: | --- |
| 6:00 AM | 9:15 AM | 120 m | 70 · High | 3 h 45 min early |
| 8:00 AM | 11:15 AM | 650 m | 34 · Moderate | 1 h 45 min early |
| **8:30 AM** | **11:45 AM** | **1,520 m** | **21 · Lower** | **1 h 15 min early** |
| 9:30 AM | 12:45 PM | 2,400 m | 14 · Lower | 15 min early |
| 10:00 AM | 1:15 PM | 2,400 m | 14 · Lower | 15 min late |

**Why 8:30 AM?** It is the earliest departure in the lower risk band that meets the deadline. Leaving at 9:30 AM reduces the sample score by seven more points but costs an hour of arrival margin. The 10 AM option misses the deadline.

Try moving the slider between these times. Select the same checkpoint on the map each time and compare its arrival time and visibility. The trip duration stays fixed so you can see the effect of the changing forecast.

> [!IMPORTANT]
> The scores are experimental planning indicators. They cannot predict accidents or guarantee safe travel. Local fog can change quickly, and traffic can shift arrival times. Follow official advisories, closures and conditions on the road.

## Features

| Screen | What you can do |
| --- | --- |
| Plan Journey · `/` | Enter your origin, destination, date, departure time and optional arrival deadline. Location search requires the API. |
| Journey · `/journey` | Explore route segments, weather readings, departure comparisons, forecast coverage and the recommended window. |
| Saved Trips · `/history` | Revisit saved journey inputs. Recalculate before travelling because forecasts change. |
| How It Works · `/methodology` | Review risk categories, data interpretation and forecast limitations. |

## How it works

The web app has two data paths. The demo can use bundled data. A custom journey needs a compatible API.

```mermaid
flowchart TD
    A[Journey planner] --> B{Data source}
    B -->|Demo| C[Fixed sample journey]
    B -->|Live| D[Journey API]
    D -->|Response| E[Compare departure times]
    C --> E
    D -->|Unavailable| F[Retry or choose demo]
    E --> G[Check route segments and deadline]
```

### From road geometry to departure options

The full live workflow is designed to work as follows.

1. **Resolve locations.** Search for places through [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api). Let the traveller confirm the correct match.
2. **Build the route.** Request road geometry, distance and travel durations from an [OSRM](https://project-osrm.org/) routing service. Preserve road geometry when splitting the journey into checkpoints.
3. **Estimate checkpoint times.** Add each leg's travel duration to the previous arrival time. A 30-minute leg followed by a 45-minute leg puts the second checkpoint 75 minutes after departure.
4. **Collect forecasts.** Batch checkpoint coordinates and fetch hourly visibility, temperature, humidity, wind and precipitation probability from [Open-Meteo](https://open-meteo.com/en/docs). Reuse the forecast data when comparing departure times.
5. **Score each option.** Match the expected arrival at each checkpoint to a forecast. Show unavailable readings explicitly.
6. **Recommend a window.** Filter out missed deadlines and inadequate coverage. Compare remaining scores and favour earlier departures when conditions are similar. Explain the choice using the actual differences in visibility, score and arrival time.

## Scoring

The frontend sample averages the mean and maximum checkpoint scores with equal weight. It selects the first feasible departure below 25, or the first feasible departure if none falls below 25.

The separate Python module evaluates one departure at a time. Its duration weighting and coverage rules differ from the sample, so identical readings can produce different scores.

### Python reference calculation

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

**Worked example.** Suppose 10 minutes score 100 and the next 30 minutes score 0. The weighted mean is 25, the worst score is 100 and 25% of covered minutes score at least 50. The result rounds to 51 (high). The short stretch with poor visibility still affects the overall result.

### Run a sample calculation

After copying the separate analysis package into the repository root, check that `backend/app/services/fog_analysis.py` exists. Then run this example from the repository root with Python 3.10 or newer. It uses synthetic readings and only the standard library.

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

The [AWS SAM template](backend/template.yaml) defines an HTTP API and a Python 3.12 Lambda function with 768 MB of memory and a 28-second timeout. The diagram shows the intended request path.

```mermaid
flowchart TD
    UI[React client] --> GW[Amazon API Gateway HTTP API]
    GW --> L[AWS Lambda]
    L --> API[FastAPI via Mangum]
    API --> G[Open-Meteo location and weather data]
    API --> R[OSRM road routes]
    API --> E[Checkpoint scoring and departure comparison]
```

> [!NOTE]
> At [revision 1fa0e00](https://github.com/harishhardik/FogGuard/tree/1fa0e0051d6533dc8041d6d23647e9eeb39f0227), the template points to `backend/app/` and `handler.handler`, but the application source is absent. Add the FastAPI app and Lambda handler before running the backend commands. The separate scoring module does not provide these entry points. Cloud deployment is unverified.

The template allows local frontend origins on port 5173 by default. Adjust `Origins` for your actual frontend address. Air quality is disabled by default, and shared caching is optional. See the [backend guide](backend/README.md) for service configuration.

### Live service setup

Required entry points are `backend/app/main.py` (FastAPI object `app`) and `backend/app/handler.py` (Lambda function `handler`).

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

The 11 standalone Python tests cover interpolation, score ordering, category boundaries, midnight rollover, duration weighting, stale and missing readings, coverage thresholds, invalid routes, timezone validation and departure changes. They do not exercise external APIs or AWS.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Demo works but location search fails | Check the API base URL and `/health`. The bundled demo is independent of the search endpoint. |
| Browser blocks a request | Match the frontend scheme, hostname and port to the API’s allowed origins. Restart Vite after editing `.env`. |
| SAM cannot find the handler | Verify both entry points and run SAM from `backend/`. |
| Map tiles are blank | Check network access to the tile provider and leave map attribution visible. |
| No recommended departure | Check whether any arrival meets the deadline and whether enough of the route has forecast data. |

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
