import httpx
from app.fogguard.cache import SharedCache
from app.fogguard.config import routing
from app.fogguard.errors import Problem
from app.fogguard.providers import Providers
from app.fogguard.models import Journey
from app.fogguard.engine import departures, analyze
from app.fogguard.checkpoints import split
from app.fogguard.models import Route, Reading
from app.fogguard.providers import nearest
from datetime import timedelta
from pathlib import Path
import json
import pytest


async def test_cache_scope_separates_route_modes():
    calls = []

    def handler(request):
        calls.append(str(request.url))
        return httpx.Response(200, json={"call": len(calls)})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as external:
        provider = Providers(external)
        car = await provider.get(
            "https://test/data", {"q": "x"}, 60, cache_scope=("route", "car")
        )
        walking = await provider.get(
            "https://test/data", {"q": "x"}, 60, cache_scope=("route", "walking")
        )
        again = await provider.get(
            "https://test/data", {"q": "x"}, 60, cache_scope=("route", "car")
        )
    assert len(calls) == 2
    assert car == again == {"call": 1}
    assert walking == {"call": 2}


def test_provider_routing_mode():
    provider = Providers(None)
    assert provider.routing_url("car") == routing
    with pytest.raises(Problem) as error:
        provider.routing_url("walking")
    assert error.value.status == 422
    assert error.value.detail["error"]["code"] == "INVALID_REQUEST"


async def test_shared(monkeypatch):
    class DB:
        def put_item(self, TableName, Item):
            self.item = Item

        def get_item(self, TableName, Key):
            assert Key["cache_key"] == self.item["cache_key"]
            return {"Item": self.item}

    fake = DB()
    monkeypatch.setattr("app.fogguard.cache.client", lambda: fake)
    cache = SharedCache("weather")
    await cache.write("sample", b'{"hourly":{}}', 5)
    assert await cache.read("sample") == {"hourly": {}}
    fake.item["expires_at"]["N"] = "0"
    assert await cache.read("sample") is None
    monkeypatch.setattr("app.fogguard.cache.client", lambda: None)
    assert await cache.read("sample") is None


@pytest.mark.parametrize("broken", [True, False])
async def test_optional_air(client, trip, monkeypatch, broken):
    original = Providers.get

    async def mock(self, url, params, *args, **kwargs):
        if "air-quality" in url:
            if broken:
                return [{}]
            return [
                {
                    "utc_offset_seconds": 0,
                    "hourly_units": {"us_aqi": "USAQI"},
                    "hourly": {"time": [params["start_hour"]], "us_aqi": [150]},
                }
            ] * 8
        return await original(self, url, params, *args)

    monkeypatch.setenv("ENABLE_AQI", "1")
    monkeypatch.setattr(Providers, "get", mock)
    a = (await client.post("/journeys/analyze", json=trip)).json()
    s = a["candidates"][0]["segments"][0]
    assert s["aqi"] == (None if broken else 150)
    assert s["risk_score"] == 78.5


def test_max_payload():
    data = json.loads(Path("app/fogguard/demo.json").read_text())
    trip = Journey(**data["journey"])
    trip.window_hours = 12
    route = Route(**data["route"])
    route.distance_km = 1500
    route, stops, fallback = split(route, data)
    first = departures(trip)[0]
    weather = {}
    for i in range(17):
        t = nearest(first) + timedelta(hours=i)
        weather[t] = Reading(visibility_m=500, forecast_time=t, data_quality="partial")
    result = analyze(
        trip, route, stops, fallback, [weather] * len(stops), first, "sample"
    )
    assert len(result.candidates) == 25 and len(stops) == 24
    assert len(json.dumps({"body": result.model_dump_json()}).encode()) < 6000000


def test_skip_incomplete_first():
    data = json.loads(Path("app/fogguard/demo.json").read_text())
    trip = Journey(**data["journey"])
    route, stops, fallback = split(Route(**data["route"]), data)
    start = departures(trip)[0]
    weather = {}
    for i in range(1, 12):
        t = nearest(start) + timedelta(hours=i)
        weather[t] = Reading(visibility_m=500, forecast_time=t, data_quality="partial")
    result = analyze(
        trip, route, stops, fallback, [weather] * len(stops), start, "sample"
    )
    assert not result.candidates[0].eligible
    assert result.recommended_candidate_id is not None
    assert result.recommendation.score_change is None
