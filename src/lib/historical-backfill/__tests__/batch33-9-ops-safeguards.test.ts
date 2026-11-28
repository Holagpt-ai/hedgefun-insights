import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const MARKER = path.join(
  REPO_ROOT,
  "scripts/historical/__tests__/.__catchup_orchestration_passed",
);

/**
 * Long-running PowerShell orchestration suite runs in the catchup-ops Vitest project
 * globalSetup (scripts/historical/__tests__/vitest-catchup-global-setup.mjs) so the
 * worker process is not blocked on RPC heartbeats during a multi-minute spawn.
 */
describe("Batch 33.9 PowerShell orchestration safeguards", () => {
  it("records a successful isolated orchestration runner in global setup", () => {
    expect(fs.existsSync(MARKER)).toBe(true);
    expect(fs.readFileSync(MARKER, "utf8")).toBe("1");
  });
});