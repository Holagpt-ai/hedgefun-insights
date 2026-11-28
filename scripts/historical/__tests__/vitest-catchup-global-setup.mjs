import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const runner = path.join(root, "scripts/historical/__tests__/run-catchup-orchestration-vitest.mjs");
const marker = path.join(root, "scripts/historical/__tests__/.__catchup_orchestration_passed");

export default function setup() {
  const result = spawnSync(process.execPath, [runner], {
    cwd: root,
    encoding: "utf8",
    env: process.env,
    maxBuffer: 32 * 1024 * 1024,
  });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
  if (result.status !== 0 || !output.includes("PASS: catchup orchestration safeguards")) {
    if (output) console.error(output);
    else if (result.error) console.error(result.error);
    process.exit(result.status ?? 1);
  }
  fs.writeFileSync(marker, "1", "utf8");
  return () => {
    try {
      fs.unlinkSync(marker);
    } catch {
      /* ignore */
    }
  };
}