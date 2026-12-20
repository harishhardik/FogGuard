# FogGuard visibility analysis

Extract both packages at the repository root. Use Python 3.10+ with no third-party dependencies.
Run from the root on Windows with `py -m unittest discover -s backend/tests -v` or use `python3` on Linux.

## Example with synthetic forecasts

```python
from datetime import datetime, timedelta
from backend.app.services.fog_analysis import analyze

start = datetime.fromisoformat("2026-12-21T06:00:00+05:30")
route = [{"name": "First exit", "minutes": 30,
          "forecast": {start: 200, start + timedelta(hours=1): 1200}}]
print(analyze(start, route))
```

Pass ordered road legs. Each duration is incremental, in minutes. Each forecast maps timezone-aware times to visibility in metres for the end of that leg. Use UTC or a fixed offset. The nearest forecast within 30 minutes wins, with ties going to the earlier time. Use None for missing readings.

The experimental score interpolates visibility anchors in the module. The route combines 45% duration-weighted mean, 35% worst score and 20% percentage of covered minutes scoring at least 50. Below 90% time coverage the route score is unknown. Inspect individual segments even when the average looks favourable. This is a planning heuristic, not a safety guarantee.

## Integration checklist

- Ajay should connect the actual routing durations and forecast timestamps, check units and verify a sample route manually.
- Kishor should run the tests, add a case using the actual provider response and check that missing readings appear as unknown in the UI.
- Run checks again after merging. These tests exercise the calculation only. Provider access, HTTP responses and AWS execution need separate verification.
