import { Star } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { RiskBadge } from "@/components/RiskBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTime, formatVisibility } from "@/lib/format";
import { riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { DepartureCandidate, RiskLevel } from "@/types/journey";

interface DepartureChartProps {
  candidates: DepartureCandidate[];
  selectedId: string;
  recommendedId: string | null;
  timezone: string;
  onSelect: (id: string) => void;
}

interface Datum {
  id: string;
  label: string;
  arrival: string;
  risk: number | null;
  level: RiskLevel;
}

const BANDS: { from: number; to: number; level: RiskLevel }[] = [
  { from: 0, to: 25, level: "lower" },
  { from: 25, to: 50, level: "moderate" },
  { from: 50, to: 75, level: "high" },
  { from: 75, to: 100, level: "severe" },
];

function statusLabel(candidate: DepartureCandidate, recommendedId: string | null): string {
  if (candidate.id === recommendedId) return "Recommended";
  if (!candidate.feasible || candidate.eligible === false) return "Not suitable";
  if (candidate.coverage_pct !== null && candidate.coverage_pct < 100) return "Partial data";
  return "Suitable";
}

export function DepartureChart({
  candidates,
  selectedId,
  recommendedId,
  timezone,
  onSelect,
}: DepartureChartProps) {
  const data: Datum[] = candidates.map((candidate) => ({
    id: candidate.id,
    label: formatTime(candidate.departure_time, timezone).replace(/\s?(AM|PM)$/, ""),
    arrival: formatTime(candidate.arrival_time, timezone),
    risk: candidate.risk_score,
    level: candidate.risk_level,
  }));
  const selected = data.find((datum) => datum.id === selectedId);
  const recommended = data.find((datum) => datum.id === recommendedId);

  return (
    <section aria-labelledby="chart-title" className="surface p-5">
      <h2 id="chart-title" className="text-sm font-semibold">
        Departure comparison
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Relative fog risk score (0–100) by departure time. Select a point to compare.
      </p>

      <div className="mt-4 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 12, right: 12, bottom: 0, left: -22 }}
            onClick={(state) => {
              const position = state?.activeTooltipIndex;
              if (typeof position !== "number") return;
              const candidate = candidates[position];
              if (candidate) onSelect(candidate.id);
            }}
            style={{ cursor: "pointer" }}
          >
            <defs>
              <linearGradient id="fg-risk-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {BANDS.map((band) => (
              <ReferenceArea
                key={band.level}
                y1={band.from}
                y2={band.to}
                fill={riskMeta(band.level).cssVar}
                fillOpacity={0.07}
                stroke="none"
                ifOverflow="hidden"
              />
            ))}
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              minTickGap={18}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const datum = payload?.[0]?.payload as Datum | undefined;
                if (!active || !datum) return null;
                return (
                  <div className="rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-float">
                    <p className="font-semibold tabular-nums">
                      Leave{" "}
                      {formatTime(
                        candidates.find((c) => c.id === datum.id)?.departure_time,
                        timezone,
                      )}
                    </p>
                    <p className="mt-0.5 text-muted-foreground tabular-nums">
                      Arrive {datum.arrival}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 tabular-nums">
                      Risk {datum.risk ?? "—"} <RiskBadge level={datum.level} />
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="risk"
              stroke="var(--primary)"
              strokeWidth={2.5}
              fill="url(#fg-risk-fill)"
              isAnimationActive={false}
              dot={{ r: 2.5, fill: "var(--card)", stroke: "var(--primary)", strokeWidth: 1.5 }}
              activeDot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            />
            {selected && (
              <ReferenceLine x={selected.label} stroke="var(--foreground)" strokeDasharray="4 4" />
            )}
            {recommended && recommended.risk !== null && (
              <ReferenceDot
                x={recommended.label}
                y={recommended.risk}
                r={8}
                fill="var(--card)"
                stroke="var(--primary)"
                strokeWidth={3}
              />
            )}
            {selected && selected.risk !== null && (
              <ReferenceDot
                x={selected.label}
                y={selected.risk}
                r={4.5}
                fill="var(--foreground)"
                stroke="var(--card)"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="block size-3 rounded-full border-[3px] border-primary bg-card"
          />
          Recommended
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="block size-2.5 rounded-full bg-foreground" />
          Selected
        </span>
      </p>

      <div className="mt-4 overflow-x-auto rounded-xl border">
        <Table className="min-w-[430px] text-[13px] [&_td]:px-2 [&_td]:whitespace-nowrap [&_th]:px-2">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Departure</TableHead>
              <TableHead>Arrival</TableHead>
              <TableHead>Min. visibility</TableHead>
              <TableHead>Risk</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {candidates.map((candidate) => {
              const isSelected = candidate.id === selectedId;
              const isRecommended = candidate.id === recommendedId;
              return (
                <TableRow
                  key={candidate.id}
                  data-state={isSelected ? "selected" : undefined}
                  onClick={() => onSelect(candidate.id)}
                  className={cn(
                    "cursor-pointer tabular-nums",
                    isRecommended && "bg-primary/[0.06]",
                    (!candidate.feasible || candidate.eligible === false) &&
                      "text-muted-foreground",
                  )}
                >
                  <TableCell className="font-medium">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(candidate.id);
                      }}
                      aria-pressed={isSelected}
                      className="rounded-sm text-left"
                    >
                      {formatTime(candidate.departure_time, timezone)}
                    </button>
                  </TableCell>
                  <TableCell>{formatTime(candidate.arrival_time, timezone)}</TableCell>
                  <TableCell>{formatVisibility(candidate.minimum_visibility_m)}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <span className="w-5">{candidate.risk_score ?? "—"}</span>
                      <RiskBadge level={candidate.risk_level} />
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {isRecommended ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <Star className="size-3.5 fill-primary" aria-hidden="true" />
                        Recommended
                      </span>
                    ) : (
                      statusLabel(candidate, recommendedId)
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
