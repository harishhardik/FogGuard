import json
import os
from pydantic import BaseModel, Field, model_validator
from math import isclose


class Policy(BaseModel):
    anchors: list[tuple[float, float]] = [
        (0, 100),
        (100, 95),
        (200, 85),
        (500, 65),
        (1000, 45),
        (2000, 25),
        (5000, 10),
        (10000, 0),
    ]
    weights: tuple[float, float, float] = (0.45, 0.35, 0.20)
    coverage: float = Field(default=90, gt=0, le=100)
    delay_per_hour: float = Field(default=1, ge=0, le=5)

    @model_validator(mode="after")
    def validate_policy(self):
        if min(self.weights) < 0 or not isclose(sum(self.weights), 1):
            raise ValueError("Weights must be nonnegative and sum to one")
        if (
            len(self.anchors) < 2
            or self.anchors[0][0] != 0
            or not all(
                a < b and 100 >= x >= y >= 0
                for (a, x), (b, y) in zip(self.anchors, self.anchors[1:])
            )
        ):
            raise ValueError("Invalid visibility curve")
        return self


policy = Policy(**json.loads(os.getenv("RISK_POLICY", "{}")))
origins = [
    x.strip()
    for x in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
]
routing = os.getenv(
    "ROUTING_URL", "https://router.project-osrm.org/route/v1/driving"
).rstrip("/")
