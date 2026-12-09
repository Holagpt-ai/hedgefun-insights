/**
 * Structured evidence for the approved Radar v52 rollout.
 * This checks one attestation. It does not require every historical
 * markdown report to have a matching manifest.
 */
import fs from "node:fs";
import path from "node:path";

export const FLY_V52 = {
  componentId: "scanner_stream_worker_fly",
  app: "stocksist-radar-v22-worker",
  release: "52",
  sourceSha: "f4d3c4e1ab4b33b657f16d096237c8a0f05db6be",
  image: "deployment-01M9BT6RYNTHGG83QNRR859TT5",
  digest: "sha256:dd098e89da1d3a1246102cea1b5939ea20aba582e94a226c67971a1cd668ba9c",
  machine: "8e4192a73d09e8",
  region: "iad",
  rollback: "51",
  evidence: "docs/release/batch-3.2b-fly-radar-worker-rollout-report.md",
};

function normalizeDigest(value) {
  return String(value ?? "").trim().toLowerCase().replace(/^sha256:/, "");
}

export function flyV52EvidenceErrors(attestation) {
  const errors = [];
  const observed = attestation?.observed ?? {};
  if (attestation?.component_id !== FLY_V52.componentId) errors.push("component_id");
  if (observed.fly_app !== FLY_V52.app) errors.push("fly_app");
  if (String(observed.release_version) !== FLY_V52.release) errors.push("release_version");
  if (observed.deploy_source_git_sha !== FLY_V52.sourceSha) errors.push("deploy_source_git_sha");
  if (observed.image_ref !== FLY_V52.image) errors.push("image_ref");
  if (normalizeDigest(observed.image_digest) !== normalizeDigest(FLY_V52.digest)) errors.push("image_digest");
  if (observed.machine_id !== FLY_V52.machine) errors.push("machine_id");
  if (observed.region !== FLY_V52.region) errors.push("region");
  if (String(observed.rollback_release_version) !== FLY_V52.rollback) errors.push("rollback_release_version");
  if (attestation?.approval_reference !== FLY_V52.evidence) errors.push("approval_reference");
  if (attestation?.observer !== "manual_import") errors.push("observer");
  return errors;
}

export function findFlyV52Attestations(attestationDir) {
  if (!fs.existsSync(attestationDir)) return [];
  return fs
    .readdirSync(attestationDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => JSON.parse(fs.readFileSync(path.join(attestationDir, name), "utf8")))
    .filter((doc) => flyV52EvidenceErrors(doc).length === 0);
}
