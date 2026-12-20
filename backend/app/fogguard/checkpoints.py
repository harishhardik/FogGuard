from dataclasses import dataclass
from itertools import accumulate
from math import radians, cos, sin, asin, sqrt, ceil, isfinite
from heapq import heapify, heappop, heappush
from .models import Route, Point, Line
from .errors import Problem


@dataclass
class Stop:
    point: Point
    seconds: float
    duration: float
    geometry: Line


def distance(a, b):
    x, y = map(radians, a)
    u, v = map(radians, b)
    return 12742000 * asin(
        sqrt(min(1, sin((y - v) / 2) ** 2 + cos(y) * cos(v) * sin((x - u) / 2) ** 2))
    )


def valid(values, n):
    return (
        isinstance(values, list)
        and len(values) == n
        and all(type(x) in (int, float) and isfinite(x) and x >= 0 for x in values)
        and sum(values) > 0
    )


def simplify(points, limit):
    # Remove vertices with least local triangle area, keeping endpoints fixed.
    if len(points) <= limit:
        return points
    left = list(range(-1, len(points) - 1))
    right = list(range(1, len(points) + 1))

    def item(i):
        x, y = points[i]
        a, b = points[left[i]]
        c, d = points[right[i]]
        return abs((a - x) * (d - y) - (b - y) * (c - x)), i, left[i], right[i]

    heap = [item(i) for i in range(1, len(points) - 1)]
    heapify(heap)
    remaining = len(points)
    while remaining > limit:
        _, i, prev, nxt = heappop(heap)
        if (left[i], right[i]) != (prev, nxt):
            continue
        right[prev], left[nxt] = nxt, prev
        right[i] = -1
        remaining -= 1
        for j in (prev, nxt):
            if 0 < j < len(points) - 1:
                heappush(heap, item(j))
    return [p for p, j in zip(points, right) if j != -1]


def split(route: Route, annotation: dict):
    if route.distance_km > 1500 or route.duration_minutes > 2160:
        raise Problem(422, "ROUTE_TOO_LONG", "Limit is 1500 km or 36 hours.")
    points = route.geometry.coordinates
    n = len(points) - 1
    if all(x == points[0] for x in points):
        raise Problem(404, "NO_ROUTE", "Route has no road extent.")
    weights = annotation.get("duration")
    fallback = not valid(weights, n)
    if fallback:
        weights = annotation.get("distance")
        if not valid(weights, n):
            weights = [distance(a, b) for a, b in zip(points, points[1:])]
    if not sum(weights):
        raise Problem(404, "NO_ROUTE", "No measurable road distance.")
    total = route.duration_minutes * 60
    count = min(24, max(8, ceil(route.distance_km / 20) + 1))
    step = total / (count - 1)
    # Checkpoints represent the road between consecutive temporal midpoints.
    marks = [0] + [(i + 0.5) * step for i in range(count - 1)] + [total]
    sum_weights = sum(weights)
    times = [v * total / sum_weights for v in accumulate(weights, initial=0)]
    times[-1] = total
    index = 0

    def at(t):
        nonlocal index
        if t == total:
            index = n
            return points[-1]
        while index < n - 1 and times[index + 1] <= t:
            index += 1
        a, b = points[index : index + 2]
        f = (t - times[index]) / (times[index + 1] - times[index])
        return tuple(round(x + (y - x) * f, 6) for x, y in zip(a, b))

    stops = []
    start = points[0]
    full = [start]
    for i, (lo, hi) in enumerate(zip(marks, marks[1:])):
        previous = index
        seconds = i * step if i < count - 1 else total
        p = at(seconds) if i else start
        end = at(hi)
        path = [start]
        for j in range(previous + 1, index + 1):
            if points[j] != path[-1]:
                path.append(points[j])
        if end != path[-1] or len(path) == 1:
            path.append(end)
        path = simplify(path, 2400 // count)
        full.extend(path[1:])
        stops.append(Stop(p, seconds, hi - lo, Line(coordinates=path)))
        start = end
    return (
        route.model_copy(update={"geometry": Line(coordinates=full)}),
        stops,
        fallback,
    )
