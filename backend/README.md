# FogGuard · Intelligent Winter Journey Planner

**AWS Winter Hacks 2026 · WeMakeDevs and AWS Builder Center**

Morning fog can change substantially between the city where a drive starts and the stretch of road a traveller reaches two hours later. FogGuard compares departure times by moving each checkpoint's arrival time through the hourly forecast. It keeps deadline misses visible, highlights short stretches with poor visibility and explains the tradeoff between waiting and leaving sooner.

The offline Delhi–Agra demonstration uses an OSRM road and simulated weather. At default settings the estimated relative score drops from 93.28 at 06:00 to 14.61 at 10:00 IST. Live requests use provider measurements and can produce entirely different results. Scores express relative conditions. They have no scientific validation as accident probabilities or guarantees of safety.

## Architecture

```mermaid
flowchart LR
  UI[React / Vite] --> GW[API Gateway HTTP API]
  GW --> L[Lambda Python 3.12 / Mangum]
  L --> API[FastAPI / Pydantic v2]
  DEV[Local Uvicorn] --> API
  API --> C[HTTPX and TTL cache]
  C --> G[Open-Meteo geocoding]
  C --> R[OSRM driving]
  R --> P[Road checkpoints]
  P --> F[Batched Open-Meteo forecasts]
  F --> E[ETA matching and risk scoring]
  D[Offline fixture] --> E
  E --> O[Deadline and coverage filters]
  O --> J[Ranked choice and explanations]
  L --> CW[CloudWatch logs]
```

See [architecture](docs/architecture.md), [formulas and tie breaking](docs/methodology.md), [API and Vite integration](docs/api.md) and the [2 minute 45 second demo](docs/demo-script.md).

## Windows quick start

From the backend directory with Python 3.12 installed, use PowerShell. The local server and offline example need no AWS account. Skip environment creation and installation if already set up.

```powershell
python --version
python -m venv .venv
$env:Path = "$PWD\.venv\Scripts;$env:Path"
python -m pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 3000
```

Open [interactive API docs](http://localhost:3000/docs) or run in another terminal from the same folder.

```powershell
$base = 'http://127.0.0.1:3000'
Invoke-RestMethod "$base/health"
(Invoke-RestMethod "$base/locations/search?q=Delhi").results
$demo = Invoke-RestMethod "$base/journeys/demo"
$demo.recommendation | ConvertTo-Json
.\.venv\Scripts\python scripts/event.py
$trip = (Get-Content events/live.json -Raw | ConvertFrom-Json).body
$live = Invoke-RestMethod "$base/journeys/analyze" -Method Post -ContentType 'application/json' -Body $trip
$live.candidates | Format-Table id,departure_time,arrival_time,feasible,coverage_pct,risk_score
$live.recommendation | ConvertTo-Json
```

To change defaults, copy `.env.example` to `.env` and start Uvicorn with `--env-file .env --no-access-log`. Prefer that flag when search queries should stay out of access logs. Default CORS origins cover Vite on localhost and 127.0.0.1 port 5173. Keep the public routing endpoint for light development only. Configure a dedicated driving service before scaling up.

## AWS SAM

Stop Uvicorn before using the same port. Install AWS SAM CLI and Docker Desktop with Linux containers running for local emulation. For this workspace SAM CLI is already in `.samvenv`. A system installation can omit that path. The default region is ap-south-1.

```powershell
$env:Path = "$PWD\.samvenv\Scripts;$PWD\.venv\Scripts;$env:Path"
sam --version
sam validate
sam validate --lint
sam build
sam local invoke JourneyFunction -e events/demo.json
python scripts/event.py
sam local invoke JourneyFunction -e events/live.json
sam local start-api --port 3000
```

Repeat the quick-start HTTP calls in another terminal. The SAM console should show invocation of `handler.handler`. Regenerate the live event before each demonstration. Docker is required for local Lambda execution. A standard SAM build downloads dependencies without Docker. Use `sam build --use-container` if local platform packaging fails.

For an **optional paid deployment**, configure AWS credentials for an authorized account, choose the region, review the template and run `sam deploy --guided`. Set Origins to your Vite site's HTTPS origin without a trailing slash and RoutingUrl to your driving endpoint. Keep IAM confirmation and change set review enabled. This creates a public HTTP API, a function and an execution role. Review costs and apply throttling before sharing. Set VITE_API_BASE_URL to the ApiUrl output, rebuild the frontend and check /health. Review logs and remove the stack with `sam delete --stack-name fogguard` when finished. No deployment is required to reproduce the local tests.

## Verification

```powershell
$env:Path = "$PWD\.venv\Scripts;$env:Path"
pytest -q
ruff check .
ruff format --check .
```

The mocked suite covers API responses, real fixture geometry, timing, scoring, deadlines, coverage, transport errors, cache expiry, CORS, proxy events and payload size. Live checks are opt-in through the HTTP commands above. On the development machine 41 backend tests passed, Ruff passed, SAM validated and built, and the TypeScript client passed strict checking. Local live Mangum requests with AQI took 4.0 s and 0.156 s for one initial and one repeated request. These are individual observations. Docker was unavailable for SAM local invocation. The sibling frontend passed 15 tests, type checking and its production build. Browser checks covered live autocomplete, route analysis, departure selection, deadline filtering and the separate demo.

## Connected frontend

The sibling React project uses its own client in `../frontend/src/services/api.ts`. Start the backend above and open a second PowerShell terminal from backend.

```powershell
cd ..\frontend
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Visit [the planner](http://127.0.0.1:5173). The local Vite environment points to http://127.0.0.1:3000. Use the demo button for simulated data or select both places from autocomplete and submit a future trip for live data. See the frontend README for dependency setup.

## Screenshots

The frontend is developed separately. Suggested captures for the submission include the route colored by segment risk, the deadline comparison and the SAM invocation beside the response. No UI screenshots are bundled.

## Limitations and privacy

Road times exclude live congestion, stops and weather delays. Hourly model grids can miss localized fog. Weather coverage can decline further into the forecast. Always check road advisories. Names and coordinates are sent to the selected providers. Cache entries can contain locations. Avoid submitting sensitive addresses and restrict access to logs and any shared cache. See the [operations notes](docs/architecture.md).

Future improvements include validation against observed visibility, a production routing service with live traffic and separately verified profiles for additional modes.

## Credits and tools

- [Open-Meteo forecast](https://open-meteo.com/en/docs), [geocoding](https://open-meteo.com/en/docs/geocoding-api) based on [GeoNames](https://www.geonames.org/) and optional [CAMS air quality via Open-Meteo](https://open-meteo.com/en/docs/air-quality-api). Follow provider attribution, [terms](https://open-meteo.com/en/terms) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) requirements. Review commercial usage separately.
- Routing by [OSRM](https://project-osrm.org/docs/v5.24.0/api/) (BSD-2-Clause). Road data and the extracted demo route © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Retain attribution in map views. See [demo server policy](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server).
- FastAPI, Pydantic, Mangum, pytest and Ruff use MIT licenses. HTTPX and Uvicorn use BSD licenses. AWS SAM CLI and Boto3 use Apache-2.0. Consult installed distributions for notices.
- OpenAI Codex assisted with implementation, tests and documentation. The runtime uses deterministic Python and requires no AI service.

