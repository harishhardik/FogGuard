import { ArrowRight, ChevronDown, CircleAlert, Sparkles } from "lucide-react";
import { useState } from "react";

import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatTime, formatVisibility } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DepartureCandidate, Recommendation } from "@/types/journey";

interface RecommendationCardProps {
  recommendation: Recommendation;
  recommended: DepartureCandidate | null;
  original: DepartureCandidate | null;
  timezone: string;
  isShowingRecommended: boolean;
  onShowRecommended: () => void;
}

function Reasons({ reasons }: { reasons: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4 border-t pt-3">
      <CollapsibleTrigger className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md text-sm font-medium">
        Why this time?
        <ChevronDown
          className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {reasons.length > 0 ? (
          <ul className="mt-2 space-y-2 text-sm leading-6 text-muted-foreground">
            {reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2.5 size-1 shrink-0 rounded-full bg-primary"
                />
                {reason}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            The analysis service didn't include an explanation with this result.
          </p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

export function RecommendationCard({
  recommendation,
  recommended,
  original,
  timezone,
  isShowingRecommended,
  onShowRecommended,
}: RecommendationCardProps) {
  if (recommendation.status !== "recommended" || !recommended) {
    const noWindow = recommendation.status === "no_feasible_window";
    return (
      <section aria-labelledby="rec-title" className="surface p-5">
        <div className="flex gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk-high" aria-hidden="true" />
          <div className="min-w-0">
            <h2 id="rec-title" className="text-base font-semibold">
              {noWindow ? "No suitable departure window" : "Not enough forecast data"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {recommendation.summary ||
                (noWindow
                  ? "None of the compared departure times fits your journey. You can still inspect each one below."
                  : "The forecast doesn't cover enough of this route to recommend a departure time.")}
            </p>
          </div>
        </div>
        <Reasons reasons={recommendation.reasons} />
      </section>
    );
  }

  const sameAsOriginal = original?.id === recommended.id;

  return (
    <section
      aria-labelledby="rec-title"
      className="surface relative overflow-hidden bg-linear-to-br from-primary/[0.07] via-card to-card p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id="rec-title"
          className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-primary uppercase"
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          Recommended departure
        </h2>
        {!isShowingRecommended && (
          <Button
            variant="outline"
            size="sm"
            onClick={onShowRecommended}
            className="h-8 rounded-full"
          >
            Show on map
          </Button>
        )}
      </div>
      <p className="mt-2 text-5xl leading-none font-semibold tracking-tight tabular-nums">
        {formatTime(recommended.departure_time, timezone)}
      </p>
      {recommendation.summary && (
        <p className="mt-3 text-[15px] leading-6 text-muted-foreground">{recommendation.summary}</p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Stat label="Estimated arrival">{formatTime(recommended.arrival_time, timezone)}</Stat>
        <Stat label="Min. forecast visibility">
          {formatVisibility(recommended.minimum_visibility_m)}
        </Stat>
        <Stat label="Relative fog risk">
          <RiskBadge level={recommended.risk_level} />
        </Stat>
      </dl>

      <div className="mt-4 rounded-xl border bg-background/60 p-3 text-sm">
        {sameAsOriginal || !original ? (
          <p className="text-muted-foreground">
            {original
              ? "The time you planned to leave is already the recommended window."
              : "Your planned departure isn't among the compared times."}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div>
              <p className="text-xs text-muted-foreground">Original departure</p>
              <p className="font-semibold tabular-nums">
                {formatTime(original.departure_time, timezone)}
                {original.risk_score !== null && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    risk {original.risk_score}
                  </span>
                )}
              </p>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">Recommended departure</p>
              <p className="font-semibold tabular-nums">
                {formatTime(recommended.departure_time, timezone)}
                {recommended.risk_score !== null && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    risk {recommended.risk_score}
                  </span>
                )}
              </p>
            </div>
            {recommendation.score_change !== null && recommendation.score_change !== 0 && (
              <p className="ml-auto rounded-full bg-risk-lower/12 px-2.5 py-1 text-xs font-semibold tabular-nums">
                Risk score {Math.abs(recommendation.score_change)} points{" "}
                {recommendation.score_change > 0 ? "lower" : "higher"}
              </p>
            )}
          </div>
        )}
      </div>

      <Reasons reasons={recommendation.reasons} />
    </section>
  );
}
