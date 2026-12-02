import { describe, expect, it } from "vitest";
import {
  parseBehaviorProfileRunnerConfig,
  PROFILE_PILOT_CANDIDATE_CAP,
} from "@/lib/behavior-profile/behavior-profile-runner-config";

describe("parseBehaviorProfileRunnerConfig", () => {
  it("defaults batch size and treats unset max securities as unlimited", () => {
    const config = parseBehaviorProfileRunnerConfig({});
    expect(config.batchSize).toBe(50);
    expect(config.maxSecurities).toBeNull();
    expect(config.pilotMode).toBe(false);
  });

  it("enables pilot mode at 25 candidates and rejects PROFILE_FORCE", () => {
    expect(() => parseBehaviorProfileRunnerConfig({
      PROFILE_MAX_SECURITIES: String(PROFILE_PILOT_CANDIDATE_CAP),
      PROFILE_FORCE: "true",
    })).toThrow(/PROFILE_FORCE is not allowed/);
    const config = parseBehaviorProfileRunnerConfig({
      PROFILE_MAX_SECURITIES: String(PROFILE_PILOT_CANDIDATE_CAP),
    });
    expect(config.pilotMode).toBe(true);
    expect(config.maxSecurities).toBe(25);
  });

  it("rejects non-integer max securities", () => {
    expect(() => parseBehaviorProfileRunnerConfig({ PROFILE_MAX_SECURITIES: "25.5" }))
      .toThrow(/finite integer/);
    expect(() => parseBehaviorProfileRunnerConfig({ PROFILE_MAX_SECURITIES: "unlimited" }))
      .toThrow(/finite integer/);
  });

  it("validates resume UUID", () => {
    expect(() => parseBehaviorProfileRunnerConfig({
      PROFILE_AFTER_SECURITY_ID: "not-a-uuid",
    })).toThrow(/valid UUID/);
    const config = parseBehaviorProfileRunnerConfig({
      PROFILE_AFTER_SECURITY_ID: "11111111-1111-4111-8111-111111111111",
    });
    expect(config.afterSecurityId).toBe("11111111-1111-4111-8111-111111111111");
  });
});