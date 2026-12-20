# FogGuard — Intelligent Winter Journey Planner

> See beyond the fog.

FogGuard analyses forecast visibility, fog, temperature and precipitation along a
route **at the time you are expected to reach each stretch**, then compares
departure times and recommends when to leave.

This repository is the frontend. The analysis itself runs in a separate Python
service on AWS, reached over REST.

## Setup

```bash
bun install
cp .env.example .env      # then point VITE_API_BASE_URL at your backend
bun run dev               # http://localhost:5173
```

| Command         | What it does                |
| --------------- | --------------------------- |
| `bun run dev`   | Start the dev server        |
| `bun run build` | Production build            |
| `bun run test`  | Run the unit tests (Vitest) |
| `bun run lint`  | Lint                        |

### Environment

| Variable            | Default                 | Purpose                      |
| ------------------- | ----------------------- | ---------------------------- |
| `VITE_API_BASE_URL` | `http://localhost:3000` | Base URL of the FogGuard API |

For the sibling FastAPI backend, run the following in separate PowerShell windows from WinterHack after installation.

```powershell
cd backend
.\.venv\Scripts\python -m uvicorn app.main:app --port 3000 --no-access-log
```

```powershell
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://127.0.0.1:5173. Set VITE_API_BASE_URL in .env.local to http://127.0.0.1:3000 for local development. For deployment, use the HTTPS API URL and configure CORS for the frontend origin before building.

## Pages

| Path           | Page                                  |
| -------------- | ------------------------------------- |
| `/`            | Home and journey planner              |
| `/journey`     | Journey analysis dashboard            |
| `/history`     | Saved journeys (browser localStorage) |
| `/methodology` | How FogGuard works                    |

## Backend API contract

Typed client: `src/services/api.ts`. Shared types: `src/types/journey.ts`.

| Method | Path                   | Used for                                  |
| ------ | ---------------------- | ----------------------------------------- |
| GET    | `/health`              | Connection status in the top bar          |
| GET    | `/locations/search?q=` | Place autocomplete                        |
| POST   | `/journeys/analyze`    | Route, forecasts and departure candidates |
| GET    | `/journeys/demo`       | Sample analysis (`data_mode: "demo"`)     |

Notes:

- GeoJSON coordinates are `[longitude, latitude]`; they are converted for Leaflet in one place (`src/components/map/RouteMap.tsx`).
- Weather values may be `null`, `risk_level` may be `"unknown"`, and `recommendation.status` may be `recommended`, `no_feasible_window` or `insufficient_data`.
- Two optional additions are understood if the backend sends them: `travel_modes` on `/health` (unsupported modes are disabled in the form) and `reading_type: "observation"` on a segment (shown as a measured observation instead of a model forecast). Without them, only car is offered and readings are labelled as model forecasts.

## Demo mode

`src/data/demoJourney.ts` is a deterministic Delhi → Agra sample: 11 departure
candidates and 8 checkpoints, generated from fixed parameters (no random values).
It powers the home preview and the offline demo. The online demo uses /journeys/demo with 13 departure options. Both are labelled
**Demo data**. A failed live request never falls back to it: the user sees
"Live analysis is currently unavailable." with Retry and Explore demo journey.

## Stack

React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, Lucide, Framer Motion,
React Leaflet with OpenStreetMap tiles, Recharts, TanStack Query, React Hook
Form, Zod and date-fns. Routing uses TanStack Router (file-based, in
`src/routes`) on TanStack Start.

## Disclaimer

FogGuard provides forecast-based planning estimates. Conditions may change
rapidly. Always follow official weather advisories, road restrictions and
actual driving conditions.
