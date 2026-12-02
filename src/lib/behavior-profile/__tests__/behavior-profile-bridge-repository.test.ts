import { describe, expect, it, vi } from "vitest";
import { behaviorProfileToRow } from "@/lib/behavior-profile/behavior-profile-record";
import { BridgeBehaviorProfileRepository } from "@/lib/behavior-profile/behavior-profile-repository";
import { buildSecurityBehaviorProfile } from "@/lib/behavior-profile/build-security-behavior-profile";
import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";

const SECURITY_ID = "11111111-1111-4111-8111-111111111111";

describe("BridgeBehaviorProfileRepository", () => {
  it("listRecomputeCandidates maps bridge result rows", async () => {
    const call = vi.fn(async () => ({
      ok: true,
      result: [
        {
          security_id: SECURITY_ID,
          max_history_date: "2024-03-01",
          max_episode_date: "2024-03-01",
          daily_row_count: 2,
          episode_row_count: 1,
          profile_computed_at: null,
          profile_latest_history_date: null,
          profile_latest_episode_date: null,
          profile_version: null,
          forward_outcome_d1_count: 0,
          forward_outcome_d5_count: 0,
          profile_forward_outcome_d1_count: null,
          profile_forward_outcome_d5_count: null,
        },
      ],
    }));
    const bridge = { call } as unknown as HistoricalBridgeClient;
    const repo = new BridgeBehaviorProfileRepository(bridge);
    const candidates = await repo.listRecomputeCandidates(null, 25);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.securityId).toBe(SECURITY_ID);
    expect(candidates[0]?.maxHistoryDate).toBe("2024-03-01");
    expect(call).toHaveBeenCalledWith("behavior_profile_list_candidates", {
      after_security_id: null,
      page_limit: 25,
    });
  });

  it("upsertSecurityBehaviorProfile forwards behavior_profile_upsert", async () => {
    const call = vi.fn(async () => ({ ok: true }));
    const bridge = { call } as unknown as HistoricalBridgeClient;
    const repo = new BridgeBehaviorProfileRepository(bridge);
    const built = buildSecurityBehaviorProfile({
      securityId: SECURITY_ID,
      dailyHistory: [],
      episodes: [],
      computedAt: "2026-09-22T18:00:00.000Z",
      config: { minSessionsForLimitedQuality: 1 },
    });
    await repo.upsertSecurityBehaviorProfile(built);
    expect(call).toHaveBeenCalledWith("behavior_profile_upsert", {
      row: behaviorProfileToRow(built),
    });
  });

  it("getForwardOutcomeAggregate uses forward_outcome_aggregate_for_security", async () => {
    const call = vi.fn(async () => ({
      ok: true,
      result: { episode_count_d1: 1, episode_count_d5: 0 },
    }));
    const bridge = { call } as unknown as HistoricalBridgeClient;
    const repo = new BridgeBehaviorProfileRepository(bridge);
    const aggregate = await repo.getForwardOutcomeAggregate(SECURITY_ID);
    expect(aggregate?.episode_count_d1).toBe(1);
    expect(call).toHaveBeenCalledWith("forward_outcome_aggregate_for_security", {
      security_id: SECURITY_ID,
    });
  });
});