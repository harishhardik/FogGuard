import httpx
import pytest
from datetime import datetime, UTC, timedelta
from app.main import app
from app.fogguard.providers import Providers, FIELDS


@pytest.fixture
def trip():
    start = (datetime.now(UTC) + timedelta(days=1)).replace(
        hour=23, minute=30, second=0, microsecond=0
    )
    return dict(
        origin=dict(name="Delhi", latitude=28, longitude=77),
        destination=dict(name="Agra", latitude=27, longitude=78),
        departure_time=start.isoformat(),
        timezone="UTC",
    )


@pytest.fixture
def state():
    return {"calls": [], "visibility": 200}


@pytest.fixture
async def client(state, monkeypatch):
    monkeypatch.setattr("app.fogguard.providers.routing", "https://test/route")

    def mock(req):
        state["calls"].append(req.url)
        if "error" in state:
            if state["error"] == "timeout":
                raise httpx.ReadTimeout("timeout")
            return httpx.Response(state["error"], headers={"Retry-After": "5"}, json={})
        if "search" in req.url.path:
            if state.get("search_results") is not None:
                return httpx.Response(200, json={"results": state["search_results"]})
            place = dict(latitude=28, longitude=77, name="Delhi")
            return httpx.Response(
                200,
                json={}
                if state.get("empty")
                else {
                    "results": [
                        dict(place, country="USA"),
                        dict(place, country_code="IN", admin1="Delhi", country="India"),
                    ]
                },
            )
        if "route" in req.url.path:
            if state.get("missing"):
                return httpx.Response(400, json={"code": "NoRoute"})
            return httpx.Response(
                200,
                json=dict(
                    code="Ok",
                    routes=[
                        dict(
                            distance=state.get("distance", 100000),
                            duration=3600,
                            geometry=dict(
                                type="LineString",
                                coordinates=[[77, 28], [77, 27], [78, 27]],
                            ),
                            legs=[
                                dict(
                                    annotation={
                                        "duration": [2700, 900],
                                        "distance": [50000, 50000],
                                    }
                                )
                            ],
                        )
                    ],
                ),
            )
        p = req.url.params
        t = datetime.fromisoformat(p["start_hour"])
        times = []
        while t <= datetime.fromisoformat(p["end_hour"]):
            times.append(t.isoformat(timespec="minutes"))
            t += timedelta(hours=1)
        units = {key: v[1] for key, v in FIELDS.items()}
        units.update(time="iso8601", visibility=state.get("unit", "m"))
        rows = []
        for i in range(len(p["latitude"].split(","))):
            h = {key: [0] * len(times) for key in FIELDS}
            h.update(
                time=times,
                visibility=[None if i == state.get("gap") else state["visibility"]]
                * len(times),
            )
            rows.append(dict(utc_offset_seconds=0, hourly_units=units, hourly=h))
        return httpx.Response(200, json=rows)

    async with (
        httpx.AsyncClient(transport=httpx.MockTransport(mock)) as external,
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://local"
        ) as c,
    ):
        monkeypatch.setattr(app.state, "providers", Providers(external))
        yield c
