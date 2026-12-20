import {
  formatDate,
  formatDuration,
  formatTime,
  formatVisibility,
  minutesBetween,
} from "@/lib/format";
import { riskMeta } from "@/lib/risk";
import type { DepartureCandidate, JourneyAnalysis, JourneyRequest } from "@/types/journey";

/** Segments in the High or Severe category. */
export function affectedSegments(candidate: DepartureCandidate): number {
  return candidate.segments.filter(
    (segment) => segment.risk_level === "high" || segment.risk_level === "severe",
  ).length;
}

/** The candidate matching the departure time the traveller asked for. */
export function findOriginalCandidate(
  analysis: JourneyAnalysis,
  request: JourneyRequest,
): DepartureCandidate | null {
  const wanted = new Date(request.departure_time).getTime();
  return (
    analysis.candidates.find(
      (candidate) => new Date(candidate.departure_time).getTime() === wanted,
    ) ??
    analysis.candidates[0] ??
    null
  );
}

export function findRecommendedCandidate(analysis: JourneyAnalysis): DepartureCandidate | null {
  if (!analysis.recommended_candidate_id) return null;
  return (
    analysis.candidates.find((candidate) => candidate.id === analysis.recommended_candidate_id) ??
    null
  );
}

/** Short status for comparison tables, distinguishing why a departure is ruled out. */
export function candidateStatusLabel(
  candidate: DepartureCandidate,
  recommendedId: string | null,
): string {
  if (candidate.id === recommendedId) return "Recommended";
  if (!candidate.feasible) return "Misses deadline";
  if (candidate.eligible === false) return "Insufficient forecast data";
  if (candidate.coverage_pct !== null && candidate.coverage_pct < 100) {
    return "Meets deadline · partial data";
  }
  return "Meets deadline";
}

/** Why a candidate can't be used, in plain words. Null when it is suitable. */
export function unsuitableReason(
  candidate: DepartureCandidate,
  deadline: string | null,
  timezone: string,
): string | null {
  if (candidate.feasible && candidate.eligible === false) {
    return "This departure has insufficient forecast coverage for a recommendation.";
  }
  if (candidate.feasible) return null;
  if (deadline) {
    const late = minutesBetween(deadline, candidate.arrival_time);
    if (late > 0) {
      return `Arrives at ${formatTime(candidate.arrival_time, timezone)}, ${formatDuration(late)} after your ${formatTime(deadline, timezone)} deadline.`;
    }
  }
  return "The analysis service marked this departure as unsuitable for your journey.";
}

/** How the selected departure compares with the one originally asked for. */
export function tradeOff(
  selected: DepartureCandidate,
  original: DepartureCandidate | null,
  timezone: string,
): string {
  if (!original || original.id === selected.id) {
    return "This is the departure time you asked for.";
  }
  const shift = minutesBetween(original.departure_time, selected.departure_time);
  const direction = shift >= 0 ? "later" : "earlier";
  const lead = `Leaving ${formatDuration(shift)} ${direction} than ${formatTime(original.departure_time, timezone)}`;
  const arrival = `moves your arrival to ${formatTime(selected.arrival_time, timezone)}`;
  if (
    (original.feasible && original.eligible === false) ||
    (selected.feasible && selected.eligible === false) ||
    selected.risk_score === null ||
    original.risk_score === null
  ) {
    return `${lead} ${arrival}. There isn’t enough forecast data to compare scores.`;
  }
  if (selected.risk_score === original.risk_score) {
    return `${lead} keeps the risk score at ${selected.risk_score} and ${arrival}.`;
  }
  const verb = selected.risk_score < original.risk_score ? "lowers" : "raises";
  return `${lead} ${verb} the risk score from ${original.risk_score} to ${selected.risk_score} and ${arrival}.`;
}

/** Plain-text summary for the Share action. */
export function journeySummary(
  analysis: JourneyAnalysis,
  request: JourneyRequest,
  shown: DepartureCandidate,
): string {
  const tz = analysis.timezone;
  const recommended = findRecommendedCandidate(analysis);
  const original = findOriginalCandidate(analysis, request);
  const describe = (candidate: DepartureCandidate) =>
    `${formatTime(candidate.departure_time, tz)} → arrive ${formatTime(candidate.arrival_time, tz)} · min. visibility ${formatVisibility(candidate.minimum_visibility_m)} · ${riskMeta(candidate.risk_level).label} risk${candidate.risk_score === null ? "" : ` (${candidate.risk_score}/100)`}`;
  const lines = [
    `FogGuard journey summary${analysis.data_mode === "demo" ? " (demo data, not a live forecast)" : ""}`,
    `${request.origin.name} → ${request.destination.name} · ${formatDate(shown.departure_time, tz)} · ${analysis.route.distance_km.toFixed(1)} km · ${formatDuration(analysis.route.duration_minutes)}`,
  ];
  if (recommended) lines.push(`Recommended departure: ${describe(recommended)}`);
  if (original && original.id !== recommended?.id) {
    lines.push(`Planned departure: ${describe(original)}`);
  }
  if (shown.id !== recommended?.id && shown.id !== original?.id) {
    lines.push(`Compared departure: ${describe(shown)}`);
  }
  if (analysis.recommendation.summary) lines.push(analysis.recommendation.summary);
  lines.push(
    "Forecast-based planning estimate. Always follow official weather advisories, road restrictions and actual driving conditions.",
  );
  return lines.join("\n");
}
