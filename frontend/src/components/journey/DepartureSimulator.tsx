import { RotateCcw, Star, TriangleAlert } from "lucide-react";

import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/format";
import { tradeOff, unsuitableReason } from "@/lib/journeyInsights";
import { riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { DepartureCandidate } from "@/types/journey";

interface DepartureSimulatorProps {
  candidates: DepartureCandidate[];
  selected: DepartureCandidate;
  original: DepartureCandidate | null;
  recommendedId: string | null;
  deadline: string | null;
  timezone: string;
  onSelect: (id: string) => void;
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
  const index = Math.max(0, candidates.indexOf(selected));
  const reason = unsuitableReason(selected, deadline, timezone);
  const labelEvery = candidates.length > 7 ? 2 : 1;

  return (
    <section aria-labelledby="sim-title" className="surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 basis-48 grow">
          <h2 id="sim-title" className="text-sm font-semibold">
            What if you left later?
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Drag to compare departure times. The map and checkpoints update with it.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 rounded-full"
          disabled={!recommendedId || selected.id === recommendedId}
          onClick={() => recommendedId && onSelect(recommendedId)}
        >
          <RotateCcw />
          Reset to recommended
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-xs text-muted-foreground">Selected departure</p>
          <p className="text-3xl leading-9 font-semibold tracking-tight tabular-nums">
            {formatTime(selected.departure_time, timezone)}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            Arrive{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {formatTime(selected.arrival_time, timezone)}
            </span>
          </span>
          <RiskBadge level={selected.risk_level} />
        </div>
      </div>

      <div className="mt-5 px-2">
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
          className="[&_[role=slider]]:size-6 [&_[role=slider]]:border-2 [&_[role=slider]]:border-primary [&_[role=slider]]:shadow-float"
        />
        <ol className="relative mt-3 h-12" aria-label="Departure options">
          {candidates.map((candidate, position) => {
            const left = candidates.length > 1 ? (position / (candidates.length - 1)) * 100 : 50;
            const suitable = candidate.feasible && candidate.eligible !== false;
            const isRecommended = candidate.id === recommendedId;
            const isSelected = candidate.id === selected.id;
            const time = formatTime(candidate.departure_time, timezone);
            return (
              <li
                key={candidate.id}
                className="absolute top-0 -translate-x-1/2"
                style={{ left: `calc(8px + (100% - 16px) * ${left / 100})` }}
              >
                <button
                  type="button"
                  onClick={() => onSelect(candidate.id)}
                  aria-label={`${time}, ${riskMeta(candidate.risk_level).label} risk${isRecommended ? ", recommended" : ""}${suitable ? "" : ", not suitable"}`}
                  aria-current={isSelected}
                  className="flex w-7 flex-col items-center gap-1 rounded-md py-0.5"
                >
                  <span className="relative flex size-4 items-center justify-center">
                    {isRecommended ? (
                      <Star className="size-4 fill-primary text-primary" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "block size-2.5 rounded-full",
                          suitable
                            ? riskMeta(candidate.risk_level).bg
                            : "border-2 border-risk-unknown bg-transparent",
                        )}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] leading-3 whitespace-nowrap tabular-nums",
                      isSelected ? "font-semibold text-foreground" : "text-muted-foreground",
                      !isSelected &&
                        (position % labelEvery !== 0 || Math.abs(position - index) === 1) &&
                        "invisible",
                      !suitable && "line-through decoration-risk-unknown",
                    )}
                  >
                    {time.replace(/\s?(AM|PM)$/, "")}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star className="size-3 fill-primary text-primary" aria-hidden="true" /> Recommended
          </span>
          <span className="flex items-center gap-1">
            <span
              aria-hidden="true"
              className="block size-2.5 rounded-full border-2 border-risk-unknown"
            />
            Not suitable
          </span>
        </p>
      </div>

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
      <p className="mt-3 text-sm leading-6 text-muted-foreground" aria-live="polite">
        {tradeOff(selected, original, timezone)}
      </p>
    </section>
  );
}
