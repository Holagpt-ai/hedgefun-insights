import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseBehaviorProfileRunnerConfig } from "@/lib/behavior-profile/behavior-profile-runner-config";
import {
  behaviorProfileConfigMatchesFinal01Caps,
  FINAL_01_PROFILE_ENV_KEYS,
} from "@/lib/historical-backfill/final-01-launch-freshness-limits";

const WRAPPER_PS1 = resolve(
  process.cwd(),
  "scripts/historical/final-01-bounded-launch-freshness.ps1",
);

describe("FINAL-01 bounded launch freshness wrapper contract", () => {
  it("sets PROFILE_* env keys that match behavior-profile-runner-config", () => {
    const script = readFileSync(WRAPPER_PS1, "utf8");
    for (const [key, value] of Object.entries(FINAL_01_PROFILE_ENV_KEYS)) {
      expect(script).toMatch(new RegExp(`${key}\\s*=\\s*"${value}"`));
    }
    expect(script).not.toMatch(/BEHAVIOR_PROFILE_/);

    const config = parseBehaviorProfileRunnerConfig({ ...FINAL_01_PROFILE_ENV_KEYS });
    expect(behaviorProfileConfigMatchesFinal01Caps(config)).toBe(true);
    expect(config.maxSecurities).toBe(50);
    expect(config.maxBatches).toBe(5);
  });

  it("checks subprocess exit codes before continuing", () => {
    const script = readFileSync(WRAPPER_PS1, "utf8");
    expect(script).toMatch(/Invoke-Final01ViteNode/);
    expect(script).toMatch(/LASTEXITCODE/);
  });
});