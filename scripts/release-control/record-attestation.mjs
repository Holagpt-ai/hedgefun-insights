#!/usr/bin/env node
/**
 * Append-only operator attestation recorder (read JSON file or stdin).
 * Usage: node record-attestation.mjs --manifest-id=final-075.provenance.v1 --input=attestation.json
 * Does not write unless --write is passed.
 */
import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "./hashes.mjs";
import { validateAttestation } from "./validate-release-manifest.mjs";

function parseArgs(argv) {
  const out = { write: false, manifestId: null, input: null };
  for (const arg of argv) {
    if (arg === "--write") out.write = true;
    if (arg.startsWith("--manifest-id=")) out.manifestId = arg.slice("--manifest-id=".length);
    if (arg.startsWith("--input=")) out.input = arg.slice("--input=".length);
  }
  return out;
}

function nextSequence(attestationDir, manifestId) {
  if (!fs.existsSync(attestationDir)) return 1;
  const seqs = fs
    .readdirSync(attestationDir)
    .filter((f) => f.startsWith(`${manifestId}.`) && f.endsWith(".json"))
    .map((f) => {
      const m = f.match(/\.(\d+)\.json$/);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => Number.isInteger(n) && n > 0);
  return seqs.length ? Math.max(...seqs) + 1 : 1;
}

const args = parseArgs(process.argv.slice(2));
if (!args.manifestId) {
  console.error("--manifest-id is required");
  process.exit(2);
}

const raw = args.input
  ? fs.readFileSync(path.resolve(REPO_ROOT, args.input), "utf8")
  : fs.readFileSync(0, "utf8");
const payload = JSON.parse(raw);
const attestationDir = path.join(REPO_ROOT, "docs/release/manifests/attestations");
const sequence = payload.sequence ?? nextSequence(attestationDir, args.manifestId);
const doc = {
  ...payload,
  schema_version: "1",
  kind: "deployment_attestation",
  manifest_id: args.manifestId,
  sequence,
};

const validation = validateAttestation(doc);
if (!validation.ok) {
  console.error(JSON.stringify({ ok: false, errors: validation.errors }, null, 2));
  process.exit(1);
}

const fileName = `${args.manifestId}.${String(sequence).padStart(3, "0")}.json`;
const rel = `docs/release/manifests/attestations/${fileName}`;
const abs = path.join(REPO_ROOT, rel);

if (!args.write) {
  console.log(JSON.stringify({ ok: true, dry_run: true, path: rel, attestation: doc }, null, 2));
  process.exit(0);
}

fs.mkdirSync(attestationDir, { recursive: true });
fs.writeFileSync(abs, JSON.stringify(doc, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ ok: true, path: rel }, null, 2));