from datetime import datetime, timedelta
import json
from pathlib import Path
import asyncio
import pytest
from app.handler import handler
from app.fogguard.models import Analysis

url = "/journeys/analyze"


async def test_health(client):
    r = await client.get("/health")
    assert r.json() == {
        "status": "ok",
        "service": "fogguard-api",
        "version": "1.0.0",
        "travel_modes": ["car"],
    }
    assert r.headers["x-request-id"]


async def test_cors(client):
    r = await client.options(
        url,
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


async def test_search(client, state):
    for _ in range(2):
        r = await client.get("/locations/search?q=Delhi")
        assert r.json()["results"][0]["display_name"] == "Delhi, India"
    assert len(state["calls"]) == 1


async def test_search_labels_and_dedupes(client, state):
    state["search_results"] = [
        dict(name="Delhi", latitude=28.61, longitude=77.21, country="India", admin1="Delhi", country_code="IN"),
        dict(name="Delhi", latitude=28.61, longitude=77.21, country="India", admin1="Delhi", country_code="IN"),
        dict(name="Delhi", latitude=28.70, longitude=77.10, country="India", admin1="Delhi", country_code="IN"),
        dict(name="Delhi", latitude=28.61, longitude=77.21, country="United States", admin1="California", admin2="Alameda County", country_code="US"),
    ]
    results = (await client.get("/locations/search?q=Delhi")).json()["results"]
    assert len(results) == 3
    assert len({r["display_name"] for r in results}) == 3
    assert results[0]["display_name"].startswith("Delhi, India (")
    assert results[1]["display_name"].startswith("Delhi, India (")
    assert results[0]["display_name"] != results[1]["display_name"]
    assert "Alameda County" in results[2]["display_name"]


async def test_empty(client, state):
    state["empty"] = True
    assert (await client.get("/locations/search?q=absent")).json() == {"results": []}


async def test_road_missing(client, state, trip):
    state["missing"] = True
    r = await client.post(url, json=trip)
    assert r.status_code == 404 and r.json()["error"]["code"] == "NO_ROUTE"
    assert len(state["calls"]) == 1


async def test_live_contract(client, state, trip):
    r = await client.post(url, json=trip)
    a = Analysis.model_validate(r.json())
    assert a.data_mode == "live" and len(a.candidates) == 13
    assert len(state["calls"]) == 2
    route, weather = state["calls"]
    assert route.path.endswith("/77.000000,28.000000;78.000000,27.000000")
    assert route.params["annotations"] == "duration,distance"
    assert len(weather.params["latitude"].split(",")) == 8
    first = a.candidates[0]
    assert a.recommended_candidate_id == "c1"
    assert first.arrival_time.date() != first.departure_time.date()
    assert first.segments[0].forecast_time - first.departure_time == timedelta(
        minutes=30
    )
    assert first.segments[-1].eta == first.arrival_time
    assert first.segments[0].geometry.coordinates[0] == (77, 28)
    assert first.segments[-1].geometry.coordinates[-1] == (78, 27)
    assert first.segments[0].aqi is None and first.coverage_pct == 100
    assert a.recommendation.score_change == 0
    assert any("Severe" in w for w in a.warnings)
    assert (await client.post(url, json=trip)).json()["recommendation"] == r.json()[
        "recommendation"
    ]
    assert len(state["calls"]) == 2


@pytest.mark.parametrize("minutes,count", [(30, 0), (60, 1), (90, 2)])
async def test_deadline(client, trip, minutes, count):
    trip["arrival_deadline"] = (
        datetime.fromisoformat(trip["departure_time"]) + timedelta(minutes=minutes)
    ).isoformat()
    a = (await client.post(url, json=trip)).json()
    assert sum(c["feasible"] for c in a["candidates"]) == count
    assert len(a["candidates"]) == 13
    assert a["recommendation"]["status"] == (
        "recommended" if count else "no_feasible_window"
    )
    if not count:
        assert a["recommended_candidate_id"] is None


async def test_missing(client, state, trip):
    state["visibility"] = None
    a = (await client.post(url, json=trip)).json()
    assert a["recommendation"]["status"] == "insufficient_data"
    c = a["candidates"][0]
    assert c["risk_score"] is None and c["risk_level"] == "unknown"
    assert c["segments"][0]["data_quality"] == "partial"


@pytest.mark.parametrize("index,eligible", [(0, True), (1, False)])
async def test_weighted_coverage(client, state, trip, index, eligible):
    state["gap"] = index
    c = (await client.post(url, json=trip)).json()["candidates"][0]
    assert c["coverage_pct"] == pytest.approx(100 * (1 - (1 if index == 0 else 2) / 14))
    assert c["eligible"] is eligible


async def test_long_route(client, state, trip):
    state["distance"] = 1499000
    trip.update(window_hours=12)
    r = await client.post(url, json=trip)
    assert len(state["calls"]) == 3 and len(r.json()["candidates"]) == 25
    assert len(r.json()["candidates"][0]["segments"]) == 24


@pytest.mark.parametrize(
    "error,status", [(429, 429), ("timeout", 504), (503, 503), (401, 502)]
)
async def test_failure(client, state, trip, error, status):
    state["error"] = error
    r = await client.post(url, json=trip)
    assert r.status_code == status and set(r.json()) == {"error"}
    assert len(state["calls"]) == (3 if error == "timeout" else 1)


@pytest.mark.parametrize(
    "change",
    [
        dict(timezone="Bad/Zone"),
        dict(travel_mode="walk"),
        dict(window_hours=13),
        dict(window_hours=12, interval_minutes=15),
        dict(departure_time="2026-01-01T00:00"),
        dict(arrival_deadline="2020-01-01T00:00Z"),
        dict(origin=dict(name="X", latitude=91, longitude=0)),
        dict(origin=dict(name=" ", latitude=1, longitude=1)),
    ],
)
async def test_invalid(client, trip, change, state):
    r = await client.post(url, json=trip | change)
    assert r.status_code == 422 and not state["calls"]


async def test_range(client, trip):
    trip["departure_time"] = "2099-12-21T06:00:00Z"
    assert (await client.post(url, json=trip)).status_code == 400


async def test_wrong_units(client, state, trip):
    state["unit"] = "km"
    assert (await client.post(url, json=trip)).status_code == 502


async def test_demo(client, state):
    r = await client.get("/journeys/demo")
    assert r.content == (await client.get("/journeys/demo")).content
    a = Analysis.model_validate(r.json())
    assert a.data_mode == "demo" and not state["calls"]
    assert a.recommendation.score_change > 0
    assert len(r.content) < 1500000
    assert a.recommended_candidate_id == "c9"


def test_gateway():
    with asyncio.Runner() as runner:
        runner.get_loop()
        response = handler(json.loads(Path("events/demo.json").read_text()), None)
        assert response["statusCode"] == 200
        assert json.loads(response["body"])["data_mode"] == "demo"
        assert len(json.dumps(response).encode()) < 6000000
