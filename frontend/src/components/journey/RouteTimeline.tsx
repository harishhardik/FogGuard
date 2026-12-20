import { ChevronDown, Flag, MapPin, Navigation } from "lucide-react";
import { useEffect, useRef } from "react";

import { RiskBadge } from "@/components/RiskBadge";
import { formatTime, formatVisibility } from "@/lib/format";
import { riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { RouteSegment } from "@/types/journey";

import { SegmentMetrics } from "./SegmentDetails";

interface RouteTimelineProps {
  segments: RouteSegment[];
  timezone: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

const RISK_PHRASE: Record<string, string> = {
  lower: "Lower visibility risk",
  moderate: "Moderate visibility risk",
  high: "High visibility risk",
  severe: "Severe visibility risk",
  unknown: "No forecast data",
};

export function RouteTimeline({ segments, timezone, selectedId, onSelect }: RouteTimelineProps) {
  const selectedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    // Only inside the desktop side panel; on phones the details open in a sheet instead.
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    selectedRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <section aria-labelledby="timeline-title" className="surface p-5">
      <h2 id="timeline-title" className="text-sm font-semibold">
        Route timeline
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Conditions at each checkpoint for the time you're expected to reach it.
      </p>
      <ol className="mt-4">
        {segments.map((segment, index) => {
          const isSelected = segment.id === selectedId;
          const isLast = index === segments.length - 1;
          const Icon = index === 0 ? Navigation : isLast ? Flag : MapPin;
          const meta = riskMeta(segment.risk_level);
          return (
            <li
              key={segment.id}
              ref={isSelected ? selectedRef : undefined}
              className="relative flex gap-3 pb-2 last:pb-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-9 bottom-0 left-[15px] w-0.5 rounded-full",
                    segment.risk_level === "unknown"
                      ? "border-l-2 border-dashed border-risk-unknown"
                      : meta.bg,
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border bg-card",
                  meta.border,
                )}
              >
                <Icon className={cn("size-3.5", meta.text)} />
              </span>
              <div
                className={cn(
                  "min-w-0 flex-1 rounded-xl border border-transparent transition-colors",
                  isSelected && "border-border bg-secondary/60",
                )}
              >
                <button
                  type="button"
                  aria-expanded={isSelected}
                  onClick={() => onSelect(isSelected ? null : segment.id)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-secondary/60"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatTime(segment.eta, timezone)}
                      </span>
                      <span className="truncate text-sm">{segment.name}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                      Visibility: {formatVisibility(segment.visibility_m)} ·{" "}
                      {RISK_PHRASE[segment.risk_level] ?? "No forecast data"}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <RiskBadge level={segment.risk_level} className="hidden sm:inline-flex" />
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-4 text-muted-foreground transition-transform",
                        isSelected && "rotate-180",
                      )}
                    />
                  </span>
                </button>
                {isSelected && (
                  <div className="px-3 pt-1 pb-3">
                    {segment.data_quality === "unavailable" ? (
                      <p className="text-sm text-muted-foreground">
                        No forecast is available for this checkpoint at this time, so it isn't
                        included in the risk score.
                      </p>
                    ) : (
                      <SegmentMetrics segment={segment} timezone={timezone} />
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
