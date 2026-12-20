import {
  Cloud,
  CloudRain,
  Droplets,
  Eye,
  Gauge,
  Thermometer,
  Wind,
  type LucideIcon,
} from "lucide-react";

import { RiskBadge } from "@/components/RiskBadge";
import { formatNumber, formatTime, formatVisibility, weatherLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RouteSegment } from "@/types/journey";

const QUALITY_LABEL: Record<string, string> = {
  available: "Available",
  partial: "Partial",
  unavailable: "Unavailable",
};

export function dataQualityLabel(segment: RouteSegment): string {
  return QUALITY_LABEL[segment.data_quality] ?? segment.data_quality;
}

export function readingLabel(segment: RouteSegment): string {
  return segment.reading_type === "observation" ? "Measured observation" : "Model forecast";
}

function Metric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="truncate text-[11px] leading-4 text-muted-foreground">{label}</dt>
        <dd className="truncate text-sm font-medium tabular-nums">{value}</dd>
      </div>
    </div>
  );
}

/** Full set of readings for one checkpoint. Missing values show a dash, never a guess. */
export function SegmentMetrics({
  segment,
  timezone,
  className,
}: {
  segment: RouteSegment;
  timezone: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Metric icon={Eye} label="Visibility" value={formatVisibility(segment.visibility_m)} />
        <Metric
          icon={Thermometer}
          label="Temperature"
          value={formatNumber(segment.temperature_c, " °C", 1)}
        />
        <Metric icon={Droplets} label="Humidity" value={formatNumber(segment.humidity_pct, " %")} />
        <Metric
          icon={Wind}
          label="Wind speed"
          value={formatNumber(segment.wind_speed_kmh, " km/h")}
        />
        <Metric
          icon={CloudRain}
          label="Precipitation chance"
          value={formatNumber(segment.precipitation_probability_pct, " %")}
        />
        <Metric icon={Cloud} label="Condition" value={weatherLabel(segment.weather_code)} />
        {segment.aqi !== null && (
          <Metric icon={Gauge} label="US AQI" value={`${Math.round(segment.aqi)} AQI`} />
        )}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        {readingLabel(segment)}
        {segment.forecast_time ? ` for ${formatTime(segment.forecast_time, timezone)}` : ""} · Data
        quality: {dataQualityLabel(segment)}
      </p>
    </div>
  );
}

/** Compact summary used in map tooltips and the floating map card. */
export function SegmentSummary({
  segment,
  timezone,
  className,
}: {
  segment: RouteSegment;
  timezone: string;
  className?: string;
}) {
  return (
    <div className={cn("w-52 text-foreground", className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{segment.name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            Arrive {formatTime(segment.eta, timezone)}
          </p>
        </div>
        <RiskBadge level={segment.risk_level} />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-muted-foreground">Visibility</dt>
          <dd className="font-medium tabular-nums">{formatVisibility(segment.visibility_m)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Temp.</dt>
          <dd className="font-medium tabular-nums">
            {formatNumber(segment.temperature_c, " °C", 1)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Humidity</dt>
          <dd className="font-medium tabular-nums">{formatNumber(segment.humidity_pct, " %")}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
        {readingLabel(segment)}
        {segment.forecast_time ? ` for ${formatTime(segment.forecast_time, timezone)}` : ""} · Data:{" "}
        {dataQualityLabel(segment).toLowerCase()}
      </p>
    </div>
  );
}
