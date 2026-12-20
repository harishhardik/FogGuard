from app.fogguard.engine import score, level, aggregate
from app.fogguard.models import Reading, Line, Route
from app.fogguard.checkpoints import split
from types import SimpleNamespace
import pytest


def test_monotone():
    scores = [score(Reading(visibility_m=v)) for v in range(11001)]
    assert 90 == scores[0] and scores[-1] == 0
    assert all(100 >= x >= y >= 0 for x, y in zip(scores, scores[1:]))
    assert score(Reading()) is None
    assert (
        score(
            Reading(
                visibility_m=0,
                humidity_pct=100,
                weather_code=45,
                temperature_c=4,
                dew_point_c=4,
            )
        )
        == 100
    )


def test_levels():
    assert list(map(level, [None, 24.99, 25, 50, 75, 100])) == [
        "unknown",
        "lower",
        "moderate",
        "high",
        "severe",
        "severe",
    ]


def test_aggregate():
    def seg(i, r, d):
        return SimpleNamespace(
            id=i,
            risk_score=r,
            duration_minutes=d,
            risk_level=level(r),
            visibility_m=100,
            temperature_c=None,
            humidity_pct=None,
        )

    result = aggregate([seg("a", 10, 9), seg("b", 90, 1)])
    assert result["risk_score"] == pytest.approx(0.45 * 18 + 0.35 * 90 + 2)
    assert result["worst_checkpoint_id"] == "b" and result["severe_risk_minutes"] == 1


@pytest.mark.parametrize(
    "annotation,x", [({}, 1), ({"distance": [3, 4]}, 1), ({"duration": [6, 1]}, 0.5)]
)
def test_split(annotation, x):
    route = Route(
        distance_km=1,
        duration_minutes=7,
        geometry=Line(coordinates=[(0, 0), (3, 0), (7, 0)]),
    )
    road, stops, fallback = split(route, annotation)
    assert fallback == ("duration" not in annotation)
    assert stops[1].seconds == 60 and stops[1].point == (x, 0)
    assert sum(s.duration for s in stops) == 420
    for a, b in zip(stops, stops[1:]):
        assert a.geometry.coordinates[-1] == b.geometry.coordinates[0]
    assert (3, 0) in road.geometry.coordinates


def test_duplicates():
    route = Route(
        distance_km=0.001,
        duration_minutes=0.01,
        geometry=Line(coordinates=[(77, 28), (77, 28), (77.00001, 28)]),
    )
    _, stops, _ = split(route, {"duration": [0, 1]})
    assert stops[-1].point == (77.00001, 28)
