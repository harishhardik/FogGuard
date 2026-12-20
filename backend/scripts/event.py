import json
from pathlib import Path
from datetime import datetime, UTC, timedelta

root = Path(__file__).resolve().parents[1]
event = json.loads((root / "events/demo.json").read_text())
trip = json.loads((root / "app/fogguard/demo.json").read_text())["journey"]
start = datetime.now(UTC).replace(microsecond=0) + timedelta(hours=1)
trip.update(
    departure_time=start.isoformat(),
    arrival_deadline=(start + timedelta(hours=7)).isoformat(),
)
event["requestContext"]["http"].update(method="POST", path="/journeys/analyze")
event["rawPath"] = "/journeys/analyze"
event["headers"]["content-type"] = "application/json"
event["body"] = json.dumps(trip)
(root / "events/live.json").write_text(json.dumps(event, indent=2))
