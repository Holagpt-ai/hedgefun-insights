import { describe, expect, it } from "vitest";
import { deriveRepeatMoverDerivedFreshness } from "@/lib/repeat-movers/derive-repeat-mover-derived-freshness";
import { unavailableRepeatMoverProfileSnapshot } from "@/lib/repeat-movers/get-repeat-mover-context";

describe("deriveRepeatMoverDerivedFreshness", () => {
  it("does not treat missing profile as zero episodes", () => {
    const result = deriveRepeatMoverDerivedFreshness({
      profile: unavailableRepeatMoverProfileSnapshot(),
      nowMs: Date.now(),
    });
    expect(result.derivedState).toBe("profile_missing");
    expect(result.disclosure).toMatch(/No verified behavior profile/);
  });

  it("flags derived refresh pending when forward outcomes lag episodes", () => {
    const result = deriveRepeatMoverDerivedFreshness({
      profile: {
        ...unavailableRepeatMoverProfileSnapshot(),
        profileAvailable: true,
        computedAt: new Date().toISOString(),
        episodeCount: 5,
        episodesWithD1Outcome: 2,
        historyEndDate: "2026-11-20",
        latestEpisodeDateUsed: "2026-11-20",
        latestSourceHistoryDate: "2026-11-20",
      },
      nowMs: Date.now(),
    });
    expect(result.derivedState).toBe("derived_refresh_pending");
  });
});