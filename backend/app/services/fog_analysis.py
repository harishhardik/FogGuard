"""Evaluate timed road segments against supplied hourly forecasts."""
from datetime import timedelta
from math import isfinite

ANCHORS = ((0,100),(100,95),(200,85),(500,65),(1000,45),(2000,25),(5000,10),(10000,0))


def visibility_score(metres):
    if metres is None:
        return None
    if not isfinite(metres) or metres < 0:
        raise ValueError("Expected nonnegative visibility in metres")
    for (a, x), (b, y) in zip(ANCHORS, ANCHORS[1:]):
        if metres <= b:
            return round(x + (y - x) * (metres - a) / (b - a))
    return 0


def category(score):
    if score is None:
        return "unknown"
    return ("lower", "moderate", "high", "severe")[min(3, score // 25)]


def analyze(departure, legs):
    """Each leg contains name, minutes and a forecast mapping aware datetimes to metres."""
    if departure.utcoffset() is None:
        raise ValueError("Departure needs a timezone")
    total = covered = weighted = high = worst = 0
    segments = []
    for leg in legs:
        duration = leg["minutes"]
        if not isfinite(duration) or duration <= 0:
            raise ValueError("Expected positive travel minutes")
        total += duration
        eta = departure + timedelta(minutes=total)
        forecast = leg["forecast"]
        if any(t.utcoffset() is None for t in forecast):
            raise ValueError("Forecast times need a timezone")
        time = min(forecast, key=lambda t: (abs(t - eta), t), default=None)
        if time is not None and abs(time - eta) > timedelta(minutes=30):
            time = None
        metres = forecast.get(time)
        score = visibility_score(metres)
        if score is not None:
            covered += duration
            weighted += duration * score
            high += duration if score >= 50 else 0
            worst = max(worst, score)
        segments.append(dict(name=leg["name"], eta=eta.isoformat(),
                             forecast_time=time.isoformat() if time else None,
                             visibility_m=metres, risk_score=score, risk_level=category(score)))
    if not total:
        raise ValueError("Empty route")
    result = None
    if covered / total >= 0.9:
        result = round(0.45 * weighted / covered + 0.35 * worst + 20 * high / covered)
    return dict(departure_time=departure.isoformat(), arrival_time=eta.isoformat(),
                risk_score=result, risk_level=category(result),
                coverage_pct=round(100 * covered / total, 2), segments=segments)
