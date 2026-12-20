import unittest
from datetime import datetime, timedelta
from backend.app.services.fog_analysis import analyze, category, visibility_score

START = datetime.fromisoformat("2026-12-20T23:30:00+05:30")


def leg(minutes, metres, offset=30):
    return dict(name="Checkpoint", minutes=minutes,
                forecast={START + timedelta(minutes=offset): metres})


class FogTests(unittest.TestCase):
    def test_visibility(self):
        self.assertEqual([visibility_score(m) for m in (0, 150, 500, 20000)], [100, 90, 65, 0])

    def test_monotonic(self):
        scores = [visibility_score(m) for m in range(11000)]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_categories(self):
        self.assertEqual([category(x) for x in (None, 24, 25, 50, 75, 100)],
                         ["unknown", "lower", "moderate", "high", "severe", "severe"])

    def test_midnight(self):
        result = analyze(START, [leg(10, 200), leg(20, 1000)])
        self.assertEqual(result["arrival_time"], "2026-12-21T00:00:00+05:30")

    def test_weighting(self):
        self.assertEqual(analyze(START, [leg(10, 0), leg(30, 10000)])["risk_score"], 51)

    def test_stale(self):
        self.assertIsNone(analyze(START, [leg(61, 500)])["risk_score"])

    def test_missing(self):
        self.assertEqual(analyze(START, [leg(30, None)])["risk_level"], "unknown")

    def test_threshold(self):
        for known, expected in [(90, 0), (89, None)]:
            result = analyze(START, [leg(known, 10000, 90), leg(100-known, None, 90)])
            self.assertEqual(result["risk_score"], expected)

    def test_invalid_routes(self):
        for legs in ([], [leg(0, 50)], [leg(15, -1)]):
            with self.assertRaises(ValueError):
                analyze(START, legs)

    def test_naive_time(self):
        with self.assertRaises(ValueError):
            analyze(START.replace(tzinfo=None), [leg(10, 200)])

    def test_departure_change(self):
        route = [leg(30, 100)]
        route[0]["forecast"][START + timedelta(minutes=90)] = 5000
        early = analyze(START, route)
        late = analyze(START + timedelta(hours=1), route)
        self.assertGreater(early["risk_score"], late["risk_score"])
