import asyncio
import os
from math import isfinite
from .cache import SharedCache
from collections import OrderedDict
from datetime import UTC, datetime, timedelta
import json
from time import monotonic

import httpx
from .models import Place, Route, Reading, Line
from .errors import Problem
from .config import routing
from .checkpoints import split

GEO = "https://geocoding-api.open-meteo.com/v1/search"
WEATHER = "https://api.open-meteo.com/v1/forecast"
FIELDS = {
    "temperature_2m": ("temperature_c", "°C"),
    "relative_humidity_2m": ("humidity_pct", "%"),
    "visibility": ("visibility_m", "m"),
    "precipitation_probability": ("precipitation_probability_pct", "%"),
    "wind_speed_10m": ("wind_speed_kmh", "km/h"),
    "weather_code": ("weather_code", "wmo code"),
    "dew_point_2m": ("dew_point_c", "°C"),
}


def nearest(t):
    return (t + timedelta(minutes=30)).replace(minute=0, second=0, microsecond=0)


def decode(row, lo, hi):
    if row["utc_offset_seconds"] != 0:
        raise ValueError
    units = row["hourly_units"]
    h = row["hourly"]
    if units["time"] != "iso8601" or not isinstance(h["time"], list):
        raise ValueError
    table = {}
    for i, s in enumerate(h["time"]):
        t = datetime.strptime(s, "%Y-%m-%dT%H:%M").replace(tzinfo=UTC)
        if t.minute or t in table or not lo <= t <= hi:
            raise ValueError
        values = {}
        for field, (key, unit) in FIELDS.items():
            series = h.get(field)
            if series is None:
                continue
            if (
                units.get(field) != unit
                or not isinstance(series, list)
                or len(series) != len(h["time"])
            ):
                raise ValueError
            if series[i] is not None:
                values[key] = series[i]
        quality = (
            "available"
            if len(values) == len(FIELDS)
            else "partial"
            if values
            else "unavailable"
        )
        table[t] = Reading(**values, forecast_time=t, data_quality=quality)
    return table


class Providers:
    def __init__(self, client):
        self.client = client
        self.cache = OrderedDict()
        self.size = 0
        self.next_route = 0
        self.lock = asyncio.Lock()
        self.shared = SharedCache(os.getenv("CACHE_TABLE"))

    async def throttle(self):
        async with self.lock:
            await asyncio.sleep(max(0, self.next_route - monotonic()))
            self.next_route = monotonic() + 1.01

    async def get(self, url, params, ttl, road=False, cache_scope=None):
        key = (url, tuple(sorted(params.items())), cache_scope)
        if key in self.cache:
            expiry, data = self.cache.pop(key)
            if monotonic() < expiry:
                self.cache[key] = (expiry, data)
                return json.loads(data)
            self.size -= len(data)
        if self.shared.name and url == WEATHER:
            cached = await self.shared.read(key)
            if cached is not None:
                return cached
        for attempt in range(3):
            delay = 0.25 * 2**attempt
            if road and routing.startswith("https://router.project-osrm.org/"):
                await self.throttle()
            try:
                response = await self.client.get(url, params=params)
            except httpx.TimeoutException:
                error = Problem(504, "UPSTREAM_TIMEOUT", "Provider timed out.")
            except httpx.RequestError:
                error = Problem(503, "UNAVAILABLE", "Provider unreachable.")
            else:
                code = response.status_code
                if (
                    road
                    and code in (400, 404)
                    and response.json().get("code") in ("NoRoute", "NoSegment")
                ):
                    raise Problem(404, "NO_ROUTE", "Unable to find a road route.")
                if code == 200:
                    data = response.content
                    result = json.loads(data)
                    if self.shared.name and url == WEATHER:
                        await self.shared.write(key, data, ttl)
                    if len(data) <= 4_000_000:
                        if key in self.cache:
                            self.size -= len(self.cache.pop(key)[1])
                        while (
                            len(self.cache) >= 256 or self.size + len(data) > 16_000_000
                        ):
                            self.size -= len(self.cache.popitem(last=False)[1][1])
                        self.cache[key] = (monotonic() + ttl, data)
                        self.size += len(data)
                    return result
                if code == 429:
                    error = Problem(429, "RATE_LIMITED", "Provider rate limit reached.")
                else:
                    error = Problem(
                        503 if code == 503 else 502,
                        "PROVIDER_ERROR",
                        "Provider request failed.",
                    )
                if code not in (429, 500, 502, 503, 504):
                    raise error
                retry = response.headers.get("retry-after")
                if retry:
                    if not retry.isdigit() or int(retry) > 2:
                        raise error
                    delay = max(delay, int(retry))
            if attempt == 2:
                raise error
            await asyncio.sleep(delay)

    async def search(self, q):
        data = await self.get(GEO, {"name": q, "count": 30, "language": "en"}, 86400)
        results = sorted(
            data.get("results", []), key=lambda p: p.get("country_code") != "IN"
        )
        places = []
        seen = set()
        for p in results:
            identity = (
                str(p.get("name", "")).strip().casefold(),
                round(float(p["latitude"]), 4),
                round(float(p["longitude"]), 4),
                str(p.get("admin1") or "").strip().casefold(),
                str(p.get("country") or "").strip().casefold(),
            )
            if identity in seen:
                continue
            seen.add(identity)
            label = ", ".join(
                dict.fromkeys(
                    str(x).strip()
                    for x in (
                        p["name"],
                        p.get("admin2"),
                        p.get("admin1"),
                        p.get("country"),
                    )
                    if x and str(x).strip()
                )
            )
            places.append((p, label))
        counts = {}
        for _, label in places:
            counts[label] = counts.get(label, 0) + 1
        output = []
        for p, label in places[:8]:
            if counts[label] > 1:
                lat = float(p["latitude"])
                lng = float(p["longitude"])
                label = (
                    f"{label} ({abs(lat):.2f}°{'N' if lat >= 0 else 'S'}, "
                    f"{abs(lng):.2f}°{'E' if lng >= 0 else 'W'})"
                )
            output.append(Place(**p, display_name=label))
        return output

    def routing_url(self, mode):
        if mode != "car":
            raise Problem(422, "INVALID_REQUEST", f"{mode} routing is not supported.")
        return routing

    async def road(self, j):
        coords = ";".join(
            f"{x:.6f},{y:.6f}" for x, y in (j.origin.point, j.destination.point)
        )
        data = await self.get(
            f"{self.routing_url(j.travel_mode)}/{coords}",
            {
                "overview": "full",
                "geometries": "geojson",
                "steps": "true",
                "annotations": "duration,distance",
            },
            21600,
            True,
            cache_scope=("route", j.travel_mode),
        )
        if data.get("code") in ("NoRoute", "NoSegment") or data.get("routes") == []:
            raise Problem(404, "NO_ROUTE", "Unable to find a road route.")
        if data["code"] != "Ok":
            raise ValueError
        r = data["routes"][0]
        route = Route(
            distance_km=r["distance"] / 1000,
            duration_minutes=r["duration"] / 60,
            geometry=Line.model_validate(r["geometry"]),
        )
        return split(route, r["legs"][0].get("annotation") or {})

    async def air(self, params):
        try:
            async with asyncio.timeout(3):
                rows = await self.get(
                    "https://air-quality-api.open-meteo.com/v1/air-quality",
                    params | {"hourly": "us_aqi"},
                    1800,
                )
                if isinstance(rows, dict):
                    rows = [rows]
                result = []
                for row in rows:
                    if (
                        row["utc_offset_seconds"] != 0
                        or row["hourly_units"]["us_aqi"] != "USAQI"
                    ):
                        return []
                    h = row["hourly"]
                    result.append(
                        {
                            datetime.strptime(t, "%Y-%m-%dT%H:%M").replace(
                                tzinfo=UTC
                            ): v
                            for t, v in zip(h["time"], h["us_aqi"], strict=True)
                            if type(v) in (int, float) and isfinite(v) and v >= 0
                        }
                    )
                return result
        except (
            TimeoutError,
            Problem,
            TypeError,
            AttributeError,
            KeyError,
            ValueError,
            OverflowError,
        ):
            return []

    async def weather(self, stops, lo, hi):
        async def batch(group):
            params = {
                "latitude": ",".join(f"{s.point[1]:.5f}" for s in group),
                "longitude": ",".join(f"{s.point[0]:.5f}" for s in group),
                "timezone": "GMT",
                "hourly": ",".join(FIELDS),
                "start_hour": lo.strftime("%Y-%m-%dT%H:%M"),
                "end_hour": hi.strftime("%Y-%m-%dT%H:%M"),
            }
            forecast = self.get(WEATHER, params, 900)
            if os.getenv("ENABLE_AQI") == "1":
                rows, air = await asyncio.gather(forecast, self.air(params))
            else:
                rows, air = await forecast, []
            if isinstance(rows, dict):
                rows = [rows]
            if len(rows) != len(group):
                raise ValueError
            decoded = [decode(row, lo, hi) for row in rows]
            if len(air) == len(group):
                for table, indices in zip(decoded, air):
                    for hour, reading in table.items():
                        reading.aqi = indices.get(hour)
            return decoded

        batches = await asyncio.gather(
            *(batch(stops[i : i + 12]) for i in range(0, len(stops), 12))
        )
        return [table for group in batches for table in group]
