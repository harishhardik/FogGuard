# Methodology

## Road and time

Use the single OSRM driving leg in GeoJSON longitude, latitude order. Normalize the cumulative nonnegative edge durations to the route's total time. This spreads any missing turn overhead proportionally. If counts disagree, values are invalid or the total is zero, use edge distances. If those are missing, sum haversine distances between successive road vertices. Flag either approximation. Reject a road with no extent.

Choose clamp(ceil(km / 20) + 1, 8, 24) equally spaced instants including both ends. Interpolate each position within its road edge. Allocate the road between adjacent time midpoints to the nearest checkpoint, so the endpoints each represent half an interval. Keep zero-time edges in the road, skip duplicate vertices and preserve shared boundaries. After timing, reduce each polyline by repeatedly dropping the smallest local triangle, capped at floor(2400 / count) vertices per segment. This bounds response size and can omit small bends.

Departures are inclusive multiples of the interval within the window. All arithmetic uses UTC. Match each ETA to its nearest UTC hour with exact half hours rounded forward. A missing matched hour stays unavailable. Never extrapolate. A 15-minute candidate spacing does not imply 15-minute forecasts.

## Segment score

Linearly interpolate between the following points and hold the last value above 10 km.

| Visibility in metres | 0 | 100 | 200 | 500 | 1000 | 2000 | 5000 | 10000 |
|---|---|---|---|---|---|---|---|---|
| Base | 100 | 95 | 85 | 65 | 45 | 25 | 10 | 0 |

Multiply the base by 0.9. Add 3 for humidity at least 95%, 2 for temperature minus dew point in [0, 2] °C and 5 for WMO fog codes 45 or 48. Cap at 100. This limits the extra weight of conditions already reflected in visibility. Missing supporting values contribute zero. Precipitation, wind and optional US AQI are context only. Zero visibility is a valid observation. Absent visibility yields null and unknown.

Round to two decimals. Lower starts at 0, moderate at 25, high at 50 and severe at 75.

## Journey and recommendation

Coverage is 100 × minutes with visibility / total minutes. Calculate the following over covered time only.

```
mean = sum(minutes × score) / covered_minutes
exposure = 100 × (high_minutes + severe_minutes) / covered_minutes
score = 0.45 × mean + 0.35 × worst + 0.20 × exposure
```

High and severe minutes are disjoint. Report the earliest worst checkpoint, even for a brief severe patch. No covered time gives a null score. Temperature is an arithmetic mean of available checkpoint values. Minimum visibility and maximum humidity ignore nulls.

Keep every candidate. Exclude late arrivals and coverage below 90% by default. Rank eligible departures by score plus one point per hour of delay, then by earlier departure. This requires a meaningful benefit to wait. The displayed score excludes that penalty. A recommendation is relative even in severe conditions. If the first candidate lacks coverage, omit the comparison. Otherwise score_change equals the first score minus the selected score.

Set RISK_POLICY to a JSON object with optional anchors (pairs of metres and score), weights (mean, worst, exposure, summing to 1), coverage and delay_per_hour. Example configuration is in ../.env.example. These are planning assumptions with no clinical or road safety validation.

