import { Info } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber, formatVisibility } from "@/lib/format";
import { affectedSegments } from "@/lib/journeyInsights";
import { riskMeta } from "@/lib/risk";
import type { DepartureCandidate } from "@/types/journey";

const ARC = "M 16 100 A 84 84 0 0 1 184 100";

function Gauge({ candidate }: { candidate: DepartureCandidate }) {
  const meta = riskMeta(candidate.risk_level);
  const score = candidate.risk_score;
  const value = score === null ? 0 : Math.min(100, Math.max(0, score));
  return (
    <div
      className="relative mx-auto w-full max-w-[220px]"
      role="img"
      aria-label={
        score === null
          ? "Fog risk score unavailable"
          : `Fog risk score ${score} out of 100, ${meta.label}`
      }
    >
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden="true">
        <path d={ARC} fill="none" stroke="var(--muted)" strokeWidth="14" strokeLinecap="round" />
        <path
          d={ARC}
          fill="none"
          stroke={meta.cssVar}
          strokeWidth="14"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${value} 100`}
          style={{ transition: "stroke-dasharray 0.5s ease, stroke 0.4s ease" }}
          opacity={score === null ? 0 : 1}
        />
        {[25, 50, 75].map((tick) => {
          const angle = Math.PI * (1 - tick / 100);
          const x = 100 + Math.cos(angle) * 84;
          const y = 100 - Math.sin(angle) * 84;
          return <circle key={tick} cx={x} cy={y} r="1.6" fill="var(--card)" />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
          {score === null ? "—" : score}
        </p>
        <p className="mt-1 text-xs font-medium text-muted-foreground">{meta.label} · of 100</p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function RiskOverview({ candidate }: { candidate: DepartureCandidate }) {
  const total = candidate.segments.length;
  return (
    <section aria-labelledby="risk-title" className="surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="risk-title" className="text-sm font-semibold">
          Journey fog risk
        </h2>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="About the fog risk score"
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Info className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64 leading-5">
            An experimental planning indicator from 0 to 100, based on forecast conditions along the
            route. It compares departure times with each other. It is not a probability of an
            accident.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="mt-3 grid items-center gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
        <Gauge candidate={candidate} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
          <Stat
            label="Minimum visibility"
            value={formatVisibility(candidate.minimum_visibility_m)}
          />
          <Stat
            label="Average temperature"
            value={formatNumber(candidate.average_temperature_c, " °C", 1)}
          />
          <Stat
            label="Maximum humidity"
            value={formatNumber(candidate.maximum_humidity_pct, " %")}
          />
          <Stat label="Affected segments" value={`${affectedSegments(candidate)} of ${total}`} />
        </dl>
      </div>
      {candidate.coverage_pct !== null && candidate.coverage_pct < 100 && (
        <p className="mt-4 rounded-xl border border-dashed bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground">
          Forecast data covers {Math.round(candidate.coverage_pct)}% of this route. Stretches
          without data are drawn as dashed grey lines and are left out of the score.
        </p>
      )}
    </section>
  );
}
