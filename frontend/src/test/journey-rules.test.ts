import { describe, expect, it } from "vitest";

import { DEMO_JOURNEY, DEMO_REQUEST } from "@/data/demoJourney";
import { tradeOff, unsuitableReason } from "@/lib/journeyInsights";
import { buildJourneyRequest, deadlineError, valuesFromRequest } from "@/lib/journeyRequest";
import { riskLevelFromScore } from "@/lib/risk";

describe("risk categories", () => {
  it("labels 0–24 Lower, 25–49 Moderate, 50–74 High, 75–100 Severe", () => {
    expect([0, 24].map(riskLevelFromScore)).toEqual(["lower", "lower"]);
    expect([25, 49].map(riskLevelFromScore)).toEqual(["moderate", "moderate"]);
    expect([50, 74].map(riskLevelFromScore)).toEqual(["high", "high"]);
    expect([75, 100].map(riskLevelFromScore)).toEqual(["severe", "severe"]);
  });

  it("treats a missing score as unknown", () => {
    expect(riskLevelFromScore(null)).toBe("unknown");
  });
});

describe("arrival deadline", () => {
  it("is optional", () => {
    expect(deadlineError({ departTime: "06:00", arriveBy: "", arriveNextDay: false })).toBeNull();
  });

  it("must be after the departure on the same day", () => {
    expect(
      deadlineError({ departTime: "06:00", arriveBy: "05:30", arriveNextDay: false }),
    ).not.toBeNull();
    expect(
      deadlineError({ departTime: "06:00", arriveBy: "13:00", arriveNextDay: false }),
    ).toBeNull();
  });

  it("supports arriving the next day", () => {
    expect(
      deadlineError({ departTime: "22:00", arriveBy: "02:00", arriveNextDay: true }),
    ).toBeNull();
    const request = buildJourneyRequest(
      {
        ...valuesFromRequest(DEMO_REQUEST),
        departTime: "22:00",
        arriveBy: "02:00",
        arriveNextDay: true,
      },
      "Asia/Kolkata",
    );
    const hours =
      (new Date(request.arrival_deadline ?? "").getTime() -
        new Date(request.departure_time).getTime()) /
      3_600_000;
    expect(hours).toBe(4);
  });
});

describe("demo journey", () => {
  const { candidates } = DEMO_JOURNEY;

  it("has at least 9 departure candidates and 8 checkpoints", () => {
    expect(candidates.length).toBeGreaterThanOrEqual(9);
    for (const candidate of candidates) {
      expect(candidate.segments.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("is labelled as demo data", () => {
    expect(DEMO_JOURNEY.data_mode).toBe("demo");
  });

  it("joins route segments end to end", () => {
    const segments = candidates[0]?.segments ?? [];
    for (let index = 1; index < segments.length; index += 1) {
      const previous = segments[index - 1]?.geometry.coordinates.at(-1);
      const start = segments[index]?.geometry.coordinates[0];
      expect(start).toEqual(previous);
    }
  });

  it("recommends a suitable departure with lower risk than the planned one", () => {
    const recommended = candidates.find(
      (candidate) => candidate.id === DEMO_JOURNEY.recommended_candidate_id,
    );
    expect(recommended?.feasible).toBe(true);
    expect(recommended?.risk_score ?? 100).toBeLessThan(candidates[0]?.risk_score ?? 0);
  });

  it("marks departures that miss the deadline as unsuitable and says why", () => {
    const late = candidates.find((candidate) => !candidate.feasible);
    expect(late).toBeDefined();
    if (!late) return;
    expect(
      new Date(late.arrival_time).getTime() >
        new Date(DEMO_REQUEST.arrival_deadline ?? "").getTime(),
    ).toBe(true);
    expect(unsuitableReason(late, DEMO_REQUEST.arrival_deadline, "Asia/Kolkata")).toContain(
      "after your 01:00 PM deadline",
    );
  });

  it("describes the trade-off against the planned departure", () => {
    const [planned, , , , , later] = candidates;
    expect(planned && later && tradeOff(later, planned, "Asia/Kolkata")).toBe(
      `Leaving 2 h 30 min later than 06:00 AM lowers the risk score from ${planned?.risk_score} to ${later?.risk_score} and moves your arrival to 11:45 AM.`,
    );
  });
});
