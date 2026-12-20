import { CircleAlert, Star } from "lucide-react";

import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { formatTime, formatVisibility } from "@/lib/format";
import type { DepartureCandidate, Recommendation } from "@/types/journey";

interface RecommendationCardProps {
  recommendation: Recommendation;
  recommended: DepartureCandidate | null;
  original: DepartureCandidate | null;
  timezone: string;
  isShowingRecommended: boolean;
  onShowRecommended: () => void;
}

/** The service's own explanation, shown in full. Nothing is added or reworded here. */
export function RecommendationReasons({
  reasons,
  recommended,
  timezone,
}: {
  reasons: string[];
  recommended: DepartureCandidate | null;
  timezone: string;
}) {
  return (
    <section aria-labelledby="why-title" className="border-b px-4 py-6 sm:px-6">
      <h2 id="why-title" className="text-lg font-semibold tracking-tight">
        {recommended
          ? `Why ${formatTime(recommended.departure_time, timezone)}`
          : "About this result"}
      </h2>
      {reasons.length > 0 ? (
        <ul className="mt-3 space-y-2 text-[15px] leading-6 text-muted-foreground">
          {reasons.map((reason) => (
            <li key={reason} className="flex gap-3">
              <span
                aria-hidden="true"
                className="mt-[11px] h-px w-3 shrink-0 bg-muted-foreground/60"
              />
              <span className="text-pretty">{reason}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
          The analysis service didn't include an explanation with this result.
        </p>
      )}
    </section>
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
      <section aria-labelledby="rec-title" className="border-b px-4 py-6 sm:px-6">
        <div className="flex gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk-high" aria-hidden="true" />
          <div className="min-w-0">
            <h2 id="rec-title" className="text-lg font-semibold tracking-tight">
              {noWindow ? "No suitable departure window" : "Not enough forecast data"}
            </h2>
            <p className="mt-1 text-[15px] leading-6 text-muted-foreground">
              {recommendation.summary ||
                (noWindow
                  ? "None of the compared departure times fits your journey. You can still inspect each one below."
                  : "The forecast doesn't cover enough of this route to recommend a departure time.")}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const sameAsOriginal = original?.id === recommended.id;
  const change = recommendation.score_change;

  return (
    <section aria-labelledby="rec-title" className="border-b px-4 py-6 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="rec-title" className="flex items-center gap-1.5 text-sm font-semibold text-primary">
          <Star className="size-3.5 fill-primary" aria-hidden="true" />
          Recommended departure
        </h2>
        <Button
          variant="outline"
          size="sm"
          onClick={onShowRecommended}
          aria-hidden={isShowingRecommended}
          tabIndex={isShowingRecommended ? -1 : 0}
          className={
            isShowingRecommended ? "invisible h-8 rounded-full" : "h-8 rounded-full px-3.5"
          }
        >
          Show on map
        </Button>
      </div>

      <p className="mt-1 text-[3.25rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
        {formatTime(recommended.departure_time, timezone)}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted-foreground tabular-nums">
        <span>
          Arrive{" "}
          <span className="font-medium text-foreground">
            {formatTime(recommended.arrival_time, timezone)}
          </span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Lowest visibility{" "}
          <span className="font-medium text-foreground">
            {formatVisibility(recommended.minimum_visibility_m)}
          </span>
        </span>
        <RiskBadge level={recommended.risk_level} />
      </p>

      {recommendation.summary && (
        <p className="mt-4 text-base leading-6 font-medium text-pretty">{recommendation.summary}</p>
      )}

      {(sameAsOriginal || !original) && (
        <p className="mt-2 text-sm text-muted-foreground">
          {original
            ? "The time you planned to leave is already the recommended window."
            : "Your planned departure isn't among the compared times."}
        </p>
      )}
      {original && !sameAsOriginal && change !== null && change !== 0 && (
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          Risk score{" "}
          <span className="font-medium text-foreground">
            {Math.abs(change)} points {change > 0 ? "lower" : "higher"}
          </span>{" "}
          than your {formatTime(original.departure_time, timezone)} plan.
        </p>
      )}
    </section>
  );
}
