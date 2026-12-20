import type { RiskLevel } from "@/types/journey";

/** 0–24 Lower, 25–49 Moderate, 50–74 High, 75–100 Severe. */
export function riskLevelFromScore(score: number | null | undefined): RiskLevel {
  if (score === null || score === undefined || Number.isNaN(score)) return "unknown";
  if (score < 25) return "lower";
  if (score < 50) return "moderate";
  if (score < 75) return "high";
  return "severe";
}

interface RiskMeta {
  label: string;
  range: string;
  text: string;
  bg: string;
  soft: string;
  border: string;
  cssVar: string;
}

export const RISK_META: Record<RiskLevel, RiskMeta> = {
  lower: {
    label: "Lower",
    range: "0–24",
    text: "text-risk-lower",
    bg: "bg-risk-lower",
    soft: "bg-risk-lower/10",
    border: "border-risk-lower/30",
    cssVar: "var(--risk-lower)",
  },
  moderate: {
    label: "Moderate",
    range: "25–49",
    text: "text-risk-moderate",
    bg: "bg-risk-moderate",
    soft: "bg-risk-moderate/10",
    border: "border-risk-moderate/30",
    cssVar: "var(--risk-moderate)",
  },
  high: {
    label: "High",
    range: "50–74",
    text: "text-risk-high",
    bg: "bg-risk-high",
    soft: "bg-risk-high/10",
    border: "border-risk-high/30",
    cssVar: "var(--risk-high)",
  },
  severe: {
    label: "Severe",
    range: "75–100",
    text: "text-risk-severe",
    bg: "bg-risk-severe",
    soft: "bg-risk-severe/10",
    border: "border-risk-severe/30",
    cssVar: "var(--risk-severe)",
  },
  unknown: {
    label: "No data",
    range: "—",
    text: "text-muted-foreground",
    bg: "bg-risk-unknown",
    soft: "bg-muted",
    border: "border-border",
    cssVar: "var(--risk-unknown)",
  },
};

export const RISK_ORDER: RiskLevel[] = ["lower", "moderate", "high", "severe", "unknown"];

export function riskMeta(level: RiskLevel | string | null | undefined): RiskMeta {
  if (level && level in RISK_META) return RISK_META[level as RiskLevel];
  return RISK_META.unknown;
}
