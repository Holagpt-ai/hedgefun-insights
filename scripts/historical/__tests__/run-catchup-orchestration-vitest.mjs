/**
 * Isolated subprocess runner for long PowerShell orchestration tests (Batch 33.9).
 * Invoked from Vitest so the suite worker is not blocked on RPC heartbeats.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ps1 = path.join(root, "scripts/historical/__tests__/catchup-orchestration.tests.ps1");
const exe = process.platform === "win32" ? "powershell.exe" : "pwsh";

const result = spawnSync(
  exe,
  ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1],
  {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    env: process.env,
  },
);

const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
if (result.error) {
  if (result.error.code === "ENOENT") {
    console.error(`${exe} is required to run catch-up orchestration tests`);
    process.exit(127);
  }
  console.error(output || result.error.message);
  process.exit(1);
}

if (!output.includes("PASS: catchup orchestration safeguards") || result.status !== 0) {
  console.error(output);
  process.exit(result.status ?? 1);
}

console.log(output);
process.exit(0);