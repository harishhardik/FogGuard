import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, UTC, timedelta
import json
import logging
from pathlib import Path
import time
from uuid import uuid4
import httpx
from fastapi import FastAPI, Request, Query
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException
from .config import origins
from .models import Journey, Route, Reading, Search, Analysis
from .providers import Providers, nearest
from .engine import departures, analyze
from .checkpoints import split
from .errors import Problem

log = logging.getLogger("fogguard")
log.setLevel(logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("mangum.http").setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(app):
    yield
    if app.state.providers:
        await app.state.providers.client.aclose()
        app.state.providers = None


app = FastAPI(title="FogGuard", version="1.0.0", lifespan=lifespan)
app.state.providers = None


def providers():
    if app.state.providers is None:
        app.state.providers = Providers(
            httpx.AsyncClient(
                timeout=httpx.Timeout(6, connect=3),
                headers={"User-Agent": "FogGuard/1.0 WinterHack"},
            )
        )
    return app.state.providers


def failure(status, code, message):
    return JSONResponse(Problem(status, code, message).detail, status_code=status)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    e = exc.errors()[0]
    field = ".".join(map(str, e["loc"][:2]))
    return failure(422, "INVALID_REQUEST", f"{field}: {e['msg']}")


@app.exception_handler(HTTPException)
async def http_error(request, exc):
    return failure(exc.status_code, "HTTP_ERROR", str(exc.detail))


@app.exception_handler(Problem)
async def problem(request, exc):
    return JSONResponse(exc.detail, status_code=exc.status)


@app.middleware("http")
async def trace(request: Request, call_next):
    start = time.monotonic()
    rid = str(uuid4())
    try:
        async with asyncio.timeout(24):
            result = await call_next(request)
    except TimeoutError:
        result = failure(504, "UPSTREAM_TIMEOUT", "Analysis timed out.")
    except Exception as exc:
        log.error(json.dumps({"request_id": rid, "exception": type(exc).__name__}))
        result = failure(500, "INTERNAL_ERROR", "Unable to process request.")
    result.headers["X-Request-ID"] = rid
    route = request.scope.get("route")
    log.info(
        json.dumps(
            {
                "request_id": rid,
                "path": getattr(route, "path", None),
                "status": result.status_code,
                "ms": round((time.monotonic() - start) * 1000),
            }
        )
    )
    return result


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Request-ID"],
    expose_headers=["X-Request-ID"],
)


async def upstream(task):
    try:
        async with asyncio.timeout(22):
            return await task
    except (ValueError, KeyError, TypeError, IndexError, AttributeError, OverflowError):
        raise Problem(
            502, "INVALID_PROVIDER_DATA", "Unexpected provider response."
        ) from None


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "fogguard-api",
        "version": "1.0.0",
        "travel_modes": ["car"],
    }


@app.get("/locations/search")
async def search(
    q: str = Query(min_length=2, max_length=100, pattern=r"^[^\p{Cc}]+$"),
) -> Search:
    if len(q.strip()) < 2:
        raise Problem(400, "INVALID_QUERY", "Enter at least two characters.")
    return Search(results=await upstream(providers().search(q.strip())))


def render(result):
    body = result.model_dump_json().encode()
    if len(body) > 5_000_000:
        raise Problem(422, "RESPONSE_TOO_LARGE", "Reduce the candidate count.")
    return Response(body, media_type="application/json")


@app.post("/journeys/analyze", response_model=Analysis)
async def live(j: Journey):
    now = datetime.now(UTC)
    starts = departures(j)
    horizon = (now + timedelta(days=16)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    if starts[0] < now - timedelta(minutes=5) or nearest(starts[-1]) >= horizon:
        raise Problem(
            400,
            "FORECAST_RANGE",
            "Choose a current or future departure within forecast range.",
        )
    async with asyncio.timeout(21):
        route, stops, fallback = await upstream(providers().road(j))
        end = nearest(starts[-1] + timedelta(seconds=stops[-1].seconds))
        if end >= horizon:
            raise Problem(
                400, "FORECAST_RANGE", "Final arrival exceeds forecast range."
            )
        tables = await upstream(providers().weather(stops, nearest(starts[0]), end))
    return render(
        analyze(j, route, stops, fallback, tables, datetime.now(UTC), str(uuid4()))
    )


@app.get("/journeys/demo", response_model=Analysis)
async def demo():
    data = json.loads(Path(__file__).with_name("demo.json").read_text())
    j = Journey(**data["journey"])
    route, stops, fallback = split(Route(**data["route"]), data)
    midnight = datetime(2026, 12, 21, tzinfo=UTC)
    tables = []
    for i in range(len(stops)):
        table = {}
        for hour, v in enumerate(data["visibility"]):
            t = midnight + timedelta(hours=hour)
            temp = 8 + hour
            fog = v <= 950
            table[t] = Reading(
                visibility_m=round(v * (1 - 0.04 * (i % 4))),
                temperature_c=temp,
                humidity_pct=98 if fog else 85 - hour,
                wind_speed_kmh=3 + hour,
                precipitation_probability_pct=0,
                weather_code=45 if fog else 2,
                dew_point_c=temp - (0.3 if fog else 4),
                forecast_time=t,
                data_quality="available",
            )
        tables.append(table)
    return render(
        analyze(
            j,
            route,
            stops,
            fallback,
            tables,
            midnight - timedelta(hours=1),
            "demo-delhi-agra",
            True,
        )
    )
