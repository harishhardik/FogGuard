import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_JOURNEY, DEMO_REQUEST } from "@/data/demoJourney";
import { unsuitableReason } from "@/lib/journeyInsights";
import { analyzeJourney, getDemoJourney } from "@/services/api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FastAPI integration", () => {
  it("surfaces structured errors without using demo data", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 400,
      json: async () => ({
        error: { code: "FORECAST_RANGE", message: "Choose a future departure." },
      }),
    }));
    await expect(analyzeJourney(DEMO_REQUEST)).rejects.toMatchObject({
      status: 400,
      message: "Choose a future departure.",
    });
  });
  it("requires an explicit demo response on the demo endpoint only", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => DEMO_JOURNEY }));
    await expect(getDemoJourney()).resolves.toMatchObject({ data_mode: "demo" });
    await expect(analyzeJourney(DEMO_REQUEST)).rejects.toMatchObject({ kind: "invalid_response" });
  });
  it("distinguishes insufficient coverage from a missed deadline", () => {
    const [original] = DEMO_JOURNEY.candidates;
    if (!original) throw Error("No sample candidate");
    expect(
      unsuitableReason({ ...original, feasible: true, eligible: false }, null, "UTC"),
    ).toContain("coverage");
  });
});
