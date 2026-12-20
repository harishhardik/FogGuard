from datetime import UTC, timedelta
from zoneinfo import ZoneInfo
from statistics import mean
from .config import policy
from .models import Reading, Segment, Candidate, Analysis, Recommendation
from .providers import nearest


def score(w: Reading):
    v = w.visibility_m
    if v is None:
        return None
    base = policy.anchors[-1][1]
    for (a, x), (b, y) in zip(policy.anchors, policy.anchors[1:]):
        if v <= b:
            base = x + (y - x) * (v - a) / (b - a)
            break
    moist = (w.humidity_pct or 0) >= 95
    saturated = (
        w.temperature_c is not None
        and w.dew_point_c is not None
        and 0 <= w.temperature_c - w.dew_point_c <= 2
    )
    return round(
        min(
            100,
            max(
                0,
                0.9 * base
                + 3 * moist
                + 2 * saturated
                + 5 * (w.weather_code in (45, 48)),
            ),
        ),
        2,
    )


def level(value):
    if value is None:
        return "unknown"
    return ("lower", "moderate", "high", "severe")[min(3, int(value // 25))]


def aggregate(segments):
    known = [s for s in segments if s.risk_score is not None]
    total = sum(s.duration_minutes for s in segments)
    covered = sum(s.duration_minutes for s in known)
    high = sum(s.duration_minutes for s in known if s.risk_level == "high")
    severe = sum(s.duration_minutes for s in known if s.risk_level == "severe")
    worst = max(known, key=lambda s: s.risk_score, default=None)
    risk = None
    if covered:
        a, b, c = policy.weights
        avg = sum(s.risk_score * s.duration_minutes for s in known) / covered
        risk = round(
            a * avg + b * worst.risk_score + c * 100 * (high + severe) / covered, 2
        )
    temps = [s.temperature_c for s in segments if s.temperature_c is not None]
    return dict(
        risk_score=risk,
        risk_level=level(risk),
        coverage_pct=round(100 * covered / total, 6),
        high_risk_minutes=round(high, 3),
        severe_risk_minutes=round(severe, 3),
        worst_checkpoint_id=worst.id if worst else None,
        minimum_visibility_m=min((s.visibility_m for s in known), default=None),
        average_temperature_c=round(mean(temps), 2) if temps else None,
        maximum_humidity_pct=max(
            (s.humidity_pct for s in segments if s.humidity_pct is not None),
            default=None,
        ),
    )


def departures(j):
    return [
        j.departure_time.astimezone(UTC) + timedelta(minutes=i)
        for i in range(0, j.window_hours * 60 + 1, j.interval_minutes)
    ]


def candidate(j, index, start, stops, tables, zone):
    segments = []
    for i, (stop, table) in enumerate(zip(stops, tables, strict=True)):
        eta = start + timedelta(seconds=stop.seconds)
        w = table.get(nearest(eta), Reading())
        value = score(w)
        name = (
            j.origin.name
            if i == 0
            else j.destination.name
            if i == len(stops) - 1
            else f"Checkpoint {i + 1}"
        )
        segments.append(
            Segment(
                **w.model_dump(exclude={"forecast_time"}),
                id=f"s{i + 1}",
                name=name,
                longitude=stop.point[0],
                latitude=stop.point[1],
                duration_minutes=stop.duration / 60,
                geometry=stop.geometry,
                eta=eta.astimezone(zone),
                risk_score=value,
                risk_level=level(value),
                forecast_time=w.forecast_time.astimezone(zone)
                if w.forecast_time
                else None,
            )
        )
    stats = aggregate(segments)
    feasible = j.arrival_deadline is None or eta <= j.arrival_deadline.astimezone(UTC)
    return Candidate(
        id=f"c{index + 1}",
        departure_time=start.astimezone(zone),
        arrival_time=eta.astimezone(zone),
        feasible=feasible,
        eligible=feasible
        and stats["coverage_pct"] >= policy.coverage
        and stats["risk_score"] is not None,
        segments=segments,
        **stats,
    )


def recommend(candidates, j):
    first = candidates[0]
    eligible = [c for c in candidates if c.eligible]
    reasons = [
        "Hourly forecasts are matched within 30 minutes of each ETA. Conditions can vary between checkpoints."
    ]
    if not eligible:
        feasible = any(c.feasible for c in candidates)
        return None, Recommendation(
            status="insufficient_data" if feasible else "no_feasible_window",
            summary=f"No feasible departure has {policy.coverage:g}% visibility coverage."
            if feasible
            else "Every arrival misses your deadline.",
            reasons=reasons,
            score_change=None,
        )

    def rank(c):
        hours = (
            c.departure_time.astimezone(UTC) - j.departure_time.astimezone(UTC)
        ).total_seconds() / 3600
        return round(c.risk_score + policy.delay_per_hour * hours, 6), hours

    best = min(eligible, key=rank)
    change = None
    if first.eligible:
        change = round(first.risk_score - best.risk_score, 2)
        if first != best:
            reasons.append(
                f"Relative score changes from {first.risk_score:g} to {best.risk_score:g}. Minimum visibility changes from {first.minimum_visibility_m:g} m to {best.minimum_visibility_m:g} m."
            )
    else:
        reasons.append(
            "The earliest trip lacks sufficient visibility coverage for comparison."
        )
    worst = next(s for s in best.segments if s.id == best.worst_checkpoint_id)
    reasons.extend(
        [
            f"Lowest adjusted score among eligible trips, including {policy.delay_per_hour:g} point(s) per hour of delay. Visibility coverage is {best.coverage_pct:.1f}%.",
            f"Highest relative risk at {worst.name} around {worst.eta:%H:%M} ({worst.risk_level}, {worst.visibility_m:g} m visibility).",
            f"Estimated arrival {best.arrival_time:%Y-%m-%d %H:%M %Z}"
            + (
                " meets the deadline."
                if j.arrival_deadline
                else ". No deadline supplied."
            ),
        ]
    )
    return best.id, Recommendation(
        status="recommended",
        summary=f"Depart at {best.departure_time:%Y-%m-%d %H:%M %Z} for a relative fog score of {best.risk_score:g} ({best.risk_level}).",
        reasons=reasons,
        score_change=change,
    )


def analyze(j, route, stops, fallback, tables, now, identifier, demo=False):
    zone = ZoneInfo(j.timezone)
    candidates = [
        candidate(j, i, t, stops, tables, zone) for i, t in enumerate(departures(j))
    ]
    selected, rec = recommend(candidates, j)
    warnings = [
        "Planning heuristic only. Check current road advisories and conditions before travel."
    ]
    if demo:
        warnings.insert(0, "Demo only. Weather is simulated.")
    if fallback:
        warnings.append("Travel times are estimated in proportion to road distance.")
    if any(c.coverage_pct < 100 for c in candidates):
        warnings.append(
            "Some visibility forecasts are missing. Scores describe covered time only."
        )
    if all(c.risk_level == "severe" for c in candidates):
        warnings.append("Severe conditions across all departures. Consider postponing.")
    elif any(c.severe_risk_minutes for c in candidates):
        warnings.append(
            "Severe conditions occur on parts of at least one trip. Review segment details."
        )
    return Analysis(
        journey_id=identifier,
        generated_at=now.astimezone(zone),
        data_mode="demo" if demo else "live",
        timezone=j.timezone,
        route=route,
        recommended_candidate_id=selected,
        recommendation=rec,
        candidates=candidates,
        warnings=warnings,
        sources=[
            "OSRM / © OpenStreetMap contributors",
            "Simulated weather" if demo else "Open-Meteo",
            *(
                ["US AQI via CAMS / Open-Meteo"]
                if any(s.aqi is not None for c in candidates for s in c.segments)
                else []
            ),
        ],
    )
