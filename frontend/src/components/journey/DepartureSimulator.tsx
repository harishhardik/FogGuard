import { Info, RotateCcw, Star, TriangleAlert } from "lucide-react";
import type { CSSProperties } from "react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber, formatTime, formatVisibility } from "@/lib/format";
import { affectedSegments, tradeOff, unsuitableReason } from "@/lib/journeyInsights";
import { riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { DepartureCandidate } from "@/types/journey";

function isSuitable(candidate: DepartureCandidate) {
  return candidate.feasible && candidate.eligible !== false;
}

interface DepartureSimulatorProps {
  candidates: DepartureCandidate[];
  selected: DepartureCandidate;
  original: DepartureCandidate | null;
  recommendedId: string | null;
  deadline: string | null;
  timezone: string;
  onSelect: (id: string) => void;
}

const SCALE = [75, 50, 25];

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-card px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

export function DepartureSimulator({
  candidates,
  selected,
  original,
  recommendedId,
  deadline,
  timezone,
  onSelect,
}: DepartureSimulatorProps) {
  const count = Math.max(1, candidates.length);
  const index = Math.max(0, candidates.indexOf(selected));
  const reason = unsuitableReason(selected, deadline, timezone);
  const labelEvery = Math.max(1, Math.ceil(count / 6));
  const columns: CSSProperties = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
  const atRecommended = !recommendedId || selected.id === recommendedId;
  const tag =
    selected.id === recommendedId
      ? "Recommended"
      : reason
        ? "Not suitable"
        : selected.id === original?.id
          ? "Your plan"
          : null;

  return (
    <section aria-labelledby="sim-title" className="@container border-b px-4 py-6 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 id="sim-title" className="text-lg font-semibold tracking-tight">
            What if you left later?
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Drag the time. The map and readings follow.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-8 shrink-0 rounded-full px-2.5", atRecommended && "invisible")}
          aria-hidden={atRecommended}
          tabIndex={atRecommended ? -1 : 0}
          onClick={() => recommendedId && onSelect(recommendedId)}
          aria-label="Reset to recommended"
        >
          <RotateCcw />
          Reset
        </Button>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Leave at</p>
          <p className="mt-1 text-4xl leading-none font-semibold tracking-[-0.025em] tabular-nums">
            {formatTime(selected.departure_time, timezone)}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground tabular-nums">
            <span>
              Arrive{" "}
              <span className="font-medium text-foreground">
                {formatTime(selected.arrival_time, timezone)}
              </span>
            </span>
            {tag && (
              <>
                <span aria-hidden="true">·</span>
                <span className={cn(tag === "Recommended" && "font-medium text-primary")}>
                  {tag}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            Fog risk score
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="About the fog risk score"
                  className="-m-1.5 flex size-7 items-center justify-center rounded-full hover:bg-accent hover:text-foreground"
                >
                  <Info className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64 leading-5">
                An experimental planning indicator from 0 to 100, based on forecast conditions along
                the route. It compares departure times with each other. It is not a probability of
                an accident.
              </TooltipContent>
            </Tooltip>
          </p>
          <p
            className="mt-1 text-4xl leading-none font-semibold tracking-[-0.025em] tabular-nums"
            aria-label={
              selected.risk_score === null
                ? "Fog risk score unavailable"
                : `Fog risk score ${selected.risk_score} out of 100`
            }
          >
            <AnimatedNumber
              value={selected.risk_score}
              format={(value) => (value === null ? "—" : String(Math.round(value)))}
            />
            <span className="ml-1 text-sm font-normal tracking-normal text-muted-foreground">
              / 100
            </span>
          </p>
          <RiskBadge level={selected.risk_level} className="mt-2" />
        </div>
      </div>

      <div className="relative mt-4 pl-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-6 h-24">
          {SCALE.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 flex translate-y-1/2 items-center gap-2"
              style={{ bottom: `${tick}%` }}
            >
              <span className="w-5 text-right text-[11px] leading-none text-muted-foreground tabular-nums">
                {tick}
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>
          ))}
        </div>

        <ol
          className="relative grid h-[120px] border-b pt-6"
          style={columns}
          aria-label="Fog risk score by departure time"
        >
          {candidates.map((candidate) => {
            const meta = riskMeta(candidate.risk_level);
            const isSelected = candidate.id === selected.id;
            const isRecommended = candidate.id === recommendedId;
            const score = candidate.risk_score;
            const time = formatTime(candidate.departure_time, timezone);
            return (
              <li key={candidate.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onSelect(candidate.id)}
                  aria-label={`${time}, ${score === null ? "no risk score" : `risk ${score}, ${meta.label}`}${isRecommended ? ", recommended" : ""}${isSuitable(candidate) ? "" : ", not suitable"}`}
                  aria-current={isSelected}
                  className="group flex h-full w-full items-end justify-center rounded-t-md px-[3px] focus-visible:outline-offset-0"
                >
                  <span
                    className={cn(
                      "relative block w-full max-w-9 rounded-t-[5px] transition-[opacity,filter] duration-200",
                      score === null
                        ? "border border-b-0 border-dashed border-risk-unknown bg-muted"
                        : isSuitable(candidate)
                          ? meta.bg
                          : "fg-hatch",
                      isSelected ? "opacity-100" : "opacity-50 group-hover:opacity-85",
                    )}
                    style={
                      {
                        height: `${score === null ? 100 : Math.max(4, Math.min(100, score))}%`,
                        "--hatch": meta.cssVar,
                      } as CSSProperties
                    }
                  >
                    {isSelected && (
                      <span className="absolute inset-x-[-12px] -top-5 text-center text-xs leading-4 font-semibold text-foreground tabular-nums">
                        {score ?? "—"}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="mt-3" style={{ marginInline: `calc(${50 / count}% - 12px)` }}>
          <Slider
            min={0}
            max={Math.max(1, candidates.length - 1)}
            step={1}
            value={[index]}
            disabled={candidates.length < 2}
            onValueChange={(value) => {
              const next = candidates[value[0] ?? 0];
              if (next) onSelect(next.id);
            }}
            aria-label="Departure time"
            aria-valuetext={formatTime(selected.departure_time, timezone)}
            className="h-6 cursor-pointer [&_[role=slider]]:size-6 [&_[role=slider]]:cursor-grab [&_[role=slider]]:border-2 [&_[role=slider]]:border-foreground [&_[role=slider]]:bg-card [&_[role=slider]]:shadow-float [&_[role=slider]]:transition-transform [&_[role=slider]]:hover:scale-110 [&_[role=slider]]:focus-visible:ring-4 [&_[role=slider]]:focus-visible:ring-ring/35 [&_[role=slider]]:active:scale-110 [&_[role=slider]]:active:cursor-grabbing [&>span:first-child]:h-1 [&>span:first-child]:bg-border [&>span:first-child>span]:bg-transparent"
          />
        </div>

        <ol className="mt-1 grid" style={columns} aria-hidden="true">
          {candidates.map((candidate, position) => {
            const isSelected = candidate.id === selected.id;
            const isRecommended = candidate.id === recommendedId;
            const isOriginal = candidate.id === original?.id;
            return (
              <li key={candidate.id} className="flex min-w-0 flex-col items-center gap-1">
                <span className="flex h-3.5 items-center justify-center">
                  {isRecommended ? (
                    <Star className="size-3.5 fill-primary text-primary" />
                  ) : isOriginal ? (
                    <span className="block size-2 rounded-full border-2 border-foreground" />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "text-[11px] leading-3 whitespace-nowrap tabular-nums",
                    isSelected ? "font-semibold text-foreground" : "text-muted-foreground",
                    !isSelected &&
                      (position % labelEvery !== 0 || Math.abs(position - index) < labelEvery) &&
                      "invisible",
                  )}
                >
                  {formatTime(candidate.departure_time, timezone).replace(/\s?(AM|PM)$/, "")}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Star className="size-3 fill-primary text-primary" aria-hidden="true" /> Recommended
        </span>
        {original && original.id !== recommendedId && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="block size-2 rounded-full border-2 border-foreground"
            />
            Your plan
          </span>
        )}
        {candidates.some((candidate) => !isSuitable(candidate)) && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="fg-hatch block size-3 rounded-[3px]"
              style={{ "--hatch": "var(--muted-foreground)" } as CSSProperties}
            />
            Not suitable
          </span>
        )}
      </p>

      {reason && (
        <p
          role="status"
          className="mt-4 flex gap-2 rounded-xl border border-risk-high/30 bg-risk-high/10 px-3 py-2.5 text-sm leading-5"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-risk-high" aria-hidden="true" />
          <span>
            <span className="font-semibold">Not suitable.</span> {reason}
          </span>
        </p>
      )}
      <p className="mt-4 text-[15px] leading-6 text-pretty" aria-live="polite">
        {tradeOff(selected, original, timezone)}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border @xl:grid-cols-4">
        <Metric label="Lowest visibility">
          <AnimatedNumber value={selected.minimum_visibility_m} format={formatVisibility} />
        </Metric>
        <Metric label="Avg. temperature">
          <AnimatedNumber
            value={selected.average_temperature_c}
            format={(value) => formatNumber(value, " °C", 1)}
          />
        </Metric>
        <Metric label="Max. humidity">
          <AnimatedNumber
            value={selected.maximum_humidity_pct}
            format={(value) => formatNumber(value, " %")}
          />
        </Metric>
        <Metric label="High-risk stretches">
          {affectedSegments(selected)} of {selected.segments.length}
        </Metric>
      </dl>
      {selected.coverage_pct !== null && selected.coverage_pct < 100 && (
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Forecast data covers {Math.round(selected.coverage_pct)}% of this route at this time.
          Stretches without data are drawn as dashed grey lines and are left out of the score.
        </p>
      )}
    </section>
  );
}
