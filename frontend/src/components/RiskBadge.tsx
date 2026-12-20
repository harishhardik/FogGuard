import { FlaskConical } from "lucide-react";

import { riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/types/journey";

export function RiskDot({ level, className }: { level: RiskLevel; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", riskMeta(level).bg, className)}
    />
  );
}

export function RiskBadge({ level, className }: { level: RiskLevel; className?: string }) {
  const meta = riskMeta(level);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground",
        meta.soft,
        meta.border,
        className,
      )}
    >
      <RiskDot level={level} />
      {meta.label}
    </span>
  );
}

/** Always shown whenever sample data is on screen. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-risk-moderate/40 bg-risk-moderate/15 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-foreground",
        className,
      )}
    >
      <FlaskConical className="size-3.5 text-risk-moderate" aria-hidden="true" />
      Demo data
    </span>
  );
}
