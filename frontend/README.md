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
| `VITE_API_BASE_URL` | AWS API Gateway URL     | Base URL of the FogGuard API |

For local development with the sibling FastAPI backend, set `VITE_API_BASE_URL=http://127.0.0.1:3000` in `.env.local`. Production builds require this variable to be an HTTPS URL; Amplify sets it to the deployed API Gateway endpoint.

## AWS Amplify Hosting

The TanStack Start build runs in SPA mode and writes its static shell to
`dist/client/index.html`. Amplify must publish `frontend/dist/client`, not
`frontend/dist` or `frontend/dist/server`.

The repository-root `amplify.yml` contains the monorepo build settings for
legacy Amplify Hosting. `frontend/amplify.jsonc` configures the build and SPA
fallback for current Amplify deployments. The app root is `frontend`; commands
and artifact paths are relative to that directory. For an existing Amplify app,
set its monorepo app root to `frontend` (and `AMPLIFY_MONOREPO_APP_ROOT=frontend`
if the console does not set it automatically), then add
`VITE_API_BASE_URL=https://l5hez067a8.execute-api.ap-south-1.amazonaws.com` to
the app's build environment if it is not already provided by the build spec.
For legacy Amplify Hosting, add its SPA rewrite rule after any more-specific
rules: source
`</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`,
target `/index.html`, status `200`.

The deployed API must also allow the exact frontend origin
`https://fogguard-l1tjzo.amplify.app` for browser requests. The existing
`backend/samconfig.toml` now includes it in the SAM `Origins` parameter; the
live API will not use this change until the backend stack is redeployed and its
change set is reviewed. From the repository root, run `sam deploy` in
`backend/` and approve the reviewed change set before testing live API calls.

Do not deploy the `dist/server` output: the frontend uses no server functions
or server-only route loaders, and its route data calls the API Gateway directly
from the browser.

For local development with the sibling FastAPI backend, run these in separate
PowerShell windows from the repository root after installing backend dependencies.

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
