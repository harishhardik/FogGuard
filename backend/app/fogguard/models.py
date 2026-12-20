from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    AwareDatetime,
    StringConstraints,
    field_validator,
    model_validator,
)

Name = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=120, pattern=r"^[^\p{Cc}]+$"
    ),
]
Lat = Annotated[float, Field(ge=-90, le=90, strict=True)]
Lon = Annotated[float, Field(ge=-180, le=180, strict=True)]
Point = tuple[Lon, Lat]
Level = Literal["lower", "moderate", "high", "severe", "unknown"]


class Location(BaseModel):
    name: Name
    latitude: Lat
    longitude: Lon

    @property
    def point(self):
        return (self.longitude, self.latitude)


class Place(Location):
    display_name: str


class Search(BaseModel):
    results: list[Place]


class Journey(BaseModel):
    model_config = ConfigDict(extra="forbid")
    origin: Location
    destination: Location
    departure_time: AwareDatetime
    arrival_deadline: AwareDatetime | None = None
    travel_mode: Literal["car"] = "car"
    timezone: str = "Asia/Kolkata"
    window_hours: int = Field(default=6, ge=0, le=12, strict=True)
    interval_minutes: int = Field(default=30, ge=15, le=180, strict=True)

    @field_validator("departure_time", "arrival_deadline", mode="before")
    @classmethod
    def timestamp(cls, v):
        if (
            v is not None
            and not isinstance(v, datetime)
            and (not isinstance(v, str) or "T" not in v)
        ):
            raise ValueError("Expected ISO timestamp with offset")
        return v

    @model_validator(mode="after")
    def validate_trip(self):
        try:
            ZoneInfo(self.timezone)
        except (ValueError, ZoneInfoNotFoundError):
            raise ValueError("Invalid timezone") from None
        if self.origin.point == self.destination.point:
            raise ValueError("Choose different locations")
        if self.arrival_deadline and self.arrival_deadline <= self.departure_time:
            raise ValueError("Deadline must follow departure")
        if self.window_hours * 60 // self.interval_minutes >= 25:
            raise ValueError("Maximum 25 candidates")
        return self


class Line(BaseModel):
    type: Literal["LineString"] = "LineString"
    coordinates: list[Point] = Field(min_length=2, max_length=200001)


class Route(BaseModel):
    distance_km: float = Field(gt=0, allow_inf_nan=False)
    duration_minutes: float = Field(gt=0, allow_inf_nan=False)
    geometry: Line


class Reading(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    visibility_m: float | None = Field(default=None, ge=0)
    temperature_c: float | None = None
    humidity_pct: float | None = Field(default=None, ge=0, le=100)
    wind_speed_kmh: float | None = Field(default=None, ge=0)
    precipitation_probability_pct: float | None = Field(default=None, ge=0, le=100)
    weather_code: int | None = Field(default=None, ge=0, le=99)
    dew_point_c: float | None = None
    aqi: float | None = Field(
        default=None, ge=0, description="US Air Quality Index, excluded from scoring"
    )
    forecast_time: datetime | None = None
    data_quality: Literal["available", "partial", "unavailable"] = "unavailable"


class Segment(Reading, Location):
    id: str
    geometry: Line
    duration_minutes: float
    eta: datetime
    risk_score: float | None
    risk_level: Level


class Candidate(BaseModel):
    id: str
    departure_time: datetime
    arrival_time: datetime
    feasible: bool
    eligible: bool
    risk_score: float | None
    risk_level: Level
    minimum_visibility_m: float | None
    average_temperature_c: float | None
    maximum_humidity_pct: float | None
    coverage_pct: float
    high_risk_minutes: float
    severe_risk_minutes: float
    worst_checkpoint_id: str | None
    segments: list[Segment]


class Recommendation(BaseModel):
    status: Literal["recommended", "no_feasible_window", "insufficient_data"]
    summary: str
    reasons: list[str]
    score_change: float | None


class Analysis(BaseModel):
    journey_id: str
    generated_at: datetime
    data_mode: Literal["live", "demo"]
    timezone: str
    route: Route
    recommended_candidate_id: str | None
    recommendation: Recommendation
    candidates: list[Candidate]
    warnings: list[str]
    sources: list[str]
