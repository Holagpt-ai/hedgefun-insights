import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  E2E_INTEGRATION_BRANCH,
  E2E_MAIN_BRANCH,
  INTEGRATION_BRANCH,
  MAIN_BRANCH,
  isApprovedLovableOverlay,
  synchronize,
} from "./forward-sync.mjs";
import { isLovableExecutionEvidence, isPermittedIntegrationOverlay } from "./overlay-policy.mjs";

/** Local bare-repo fixture uses disposable branch names + test-mode authorization (no production activation). */
function withTestModeAuth(fn) {
  const prev = process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
  const prevAct = process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
  try {
    process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE = "true";
    delete process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
    fn();
  } finally {
    if (prev === undefined) delete process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
    else process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE = prev;
    if (prevAct === undefined) delete process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
    else process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED = prevAct;
  }
}

/** Production-like paths in fixture require explicit activation for apply. */
function withProductionActivate(fn) {
  const prev = process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
  const prevTest = process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
  try {
    process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED = "true";
    delete process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
    fn();
  } finally {
    if (prev === undefined) delete process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
    else process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED = prev;
    if (prevTest === undefined) delete process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
    else process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE = prevTest;
  }
}

const run = (dir, ...args) => execFileSync("git", args, {
  cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
}).trim();
function write(repo, path, content) {
  const target = join(repo, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
function commit(repo, message) {
  run(repo, "add", "-A");
  run(repo, "commit", "-m", message);
}
function fixture(options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "stocksist-sync-test-"));
  const origin = join(dir, "origin.git");
  const clone = join(dir, "clone");
  const intBranch = options.integrationBranch ?? E2E_INTEGRATION_BRANCH;
  const mainBranch = options.mainBranch ?? E2E_MAIN_BRANCH;
  run(dir, "init", "--bare", "--initial-branch=main", origin);
  run(dir, "clone", origin, clone);
  run(clone, "config", "user.name", "Batch211 Test");
  run(clone, "config", "user.email", "batch211@example.invalid");
  write(clone, "src/app.ts", "export const label = 'initial';\n");
  commit(clone, "base");
  run(clone, "push", "-u", "origin", MAIN_BRANCH);
  run(clone, "checkout", "-b", intBranch);
  write(clone, ".lovable/plan.md", "Lovable local planning\n");
  write(clone, "drizzle/migrations/meta/_journal.json", "{}\n");
  write(clone, "bun.lock", "lovable-only-lock\n");
  if (options.unapprovedOverlay) write(clone, "src/rogue.ts", "export const rogue = 1;\n");
  if (options.conflict) write(clone, "src/app.ts", "export const label = 'lovable';\n");
  commit(clone, "Lovable-specific snapshot");
  run(clone, "push", "-u", "origin", intBranch);
  run(clone, "checkout", MAIN_BRANCH);
  write(clone, "src/app.ts", options.conflict ?
    "export const label = 'github';\n" : "export const label = 'approved';\n");
  commit(clone, "approved main update");
  run(clone, "push", "origin", MAIN_BRANCH);
  if (mainBranch !== MAIN_BRANCH) {
    run(clone, "push", "origin", MAIN_BRANCH + ":refs/heads/" + mainBranch);
  }
  return {
    dir, origin, clone, mainBranch, integrationBranch: intBranch,
    dispose() { rmSync(dir, { recursive: true, force: true }); },
  };
}
function remoteHead(f) {
  const ib = f.integrationBranch;
  run(f.clone, "fetch", "--no-tags", "origin", ib);
  return run(f.clone, "rev-parse", "refs/remotes/origin/" + ib);
}

test("overlay allowlist only permits known Lovable-owned paths", () => {
  assert.equal(isApprovedLovableOverlay(".lovable/plan.md"), true);
  assert.equal(isApprovedLovableOverlay("drizzle/migrations/meta/_journal.json"), true);
  assert.equal(isApprovedLovableOverlay("src/integrations/supabase/types.ts"), true);
  assert.equal(isApprovedLovableOverlay("supabase/functions/mcp/index.ts"), true);
  assert.equal(isApprovedLovableOverlay("deno.lock"), true);
  assert.equal(isApprovedLovableOverlay("drizzle.config.ts"), true);
  assert.equal(isApprovedLovableOverlay("src/pages/Trade.tsx"), false);
  assert.equal(isApprovedLovableOverlay("supabase/migrations/20261106.sql"), false);
  assert.equal(isApprovedLovableOverlay("supabase/functions/chat/index.ts"), false);
});

test("FINAL-07 class Lovable execution reports are permitted overlay drift", () => {
  const sample = "docs/release/final-07-lovable-cloud-deployment-report.md";
  assert.equal(isLovableExecutionEvidence(sample), true);
  assert.equal(isPermittedIntegrationOverlay(sample), true);
  assert.equal(isPermittedIntegrationOverlay("docs/release/manifests/final-07.consolidated.production.v1.json"), false);
});

test("continuity document merge conflicts resolve to GitHub main", () => {
  const f = fixture();
  try {
    run(f.clone, "checkout", f.integrationBranch);
    write(f.clone, "docs/SESSION_HANDOFF.md", "# Lovable-only handoff\n");
    write(f.clone, "docs/release/final-07-lovable-cloud-deployment-report.md", "# Lovable deploy report\n");
    commit(f.clone, "Lovable continuity + execution report");
    run(f.clone, "push", "origin", f.integrationBranch);
    run(f.clone, "checkout", MAIN_BRANCH);
    write(f.clone, "docs/SESSION_HANDOFF.md", "# GitHub main handoff\n");
    commit(f.clone, "main continuity");
    run(f.clone, "push", "origin", MAIN_BRANCH);
    if (f.mainBranch !== MAIN_BRANCH) {
      run(f.clone, "push", "origin", MAIN_BRANCH + ":refs/heads/" + f.mainBranch);
    }
    withTestModeAuth(() => {
      const result = synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      });
      assert.equal(result.status, "SYNCED");
      const handoff = run(f.clone, "show", result.integration_sha_after + ":docs/SESSION_HANDOFF.md");
      assert.match(handoff, /GitHub main handoff/);
      const report = run(f.clone, "show",
        result.integration_sha_after + ":docs/release/final-07-lovable-cloud-deployment-report.md");
      assert.match(report, /Lovable deploy report/);
    });
  } finally { f.dispose(); }
});

test("read-only check reports BEHIND and never pushes", () => {
  const f = fixture();
  try {
    const prior = remoteHead(f);
    const result = synchronize({
      repoDir: f.clone, mode: "check",
      mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
    });
    assert.equal(result.status, "BEHIND");
    assert.equal(result.integration_sha_after, prior);
    assert.equal(remoteHead(f), prior);
    assert.equal(existsSync(join(f.clone, ".lovable-sync-verify/status.json")), true);
  } finally { f.dispose(); }
});

test("apply without authorization returns UNKNOWN and does not push (disposable refs)", () => {
  const f = fixture();
  try {
    delete process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
    delete process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
    const prior = remoteHead(f);
    const result = synchronize({
      repoDir: f.clone, mode: "apply",
      mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
    });
    assert.equal(result.status, "UNKNOWN");
    assert.match(result.message, /TEST_MODE/i);
    assert.equal(remoteHead(f), prior);
  } finally { f.dispose(); }
});

test("production apply without activation returns UNKNOWN and does not push", () => {
  const f = fixture({ mainBranch: MAIN_BRANCH, integrationBranch: INTEGRATION_BRANCH });
  try {
    delete process.env.STOCKSIST_LOVABLE_SYNC_ACTIVATED;
    delete process.env.STOCKSIST_LOVABLE_SYNC_TEST_MODE;
    const prior = remoteHead(f);
    const result = synchronize({
      repoDir: f.clone, mode: "apply",
      mainBranch: MAIN_BRANCH, integrationBranch: INTEGRATION_BRANCH,
    });
    assert.equal(result.status, "UNKNOWN");
    assert.match(result.message, /ACTIVATED/i);
    assert.equal(remoteHead(f), prior);
  } finally { f.dispose(); }
});

test("approved apply performs ordinary fast-forward preserving Lovable-only history", () => {
  const f = fixture();
  try {
    withTestModeAuth(() => {
      const result = synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      });
      assert.equal(result.status, "SYNCED");
      assert.notEqual(result.integration_sha_after, result.integration_sha_before);
      assert.equal(remoteHead(f), result.integration_sha_after);
      run(f.clone, "fetch", "origin", MAIN_BRANCH);
      run(f.clone, "merge-base", "--is-ancestor",
        "refs/remotes/origin/" + MAIN_BRANCH, result.integration_sha_after);
      const overlay = run(f.clone, "show", result.integration_sha_after + ":.lovable/plan.md");
      assert.match(overlay, /Lovable local planning/);
      const src = run(f.clone, "show", result.integration_sha_after + ":src/app.ts");
      assert.match(src, /approved/);
    });
  } finally { f.dispose(); }
});

test("repeated apply is idempotent and creates no extra merge", () => {
  const f = fixture();
  try {
    withTestModeAuth(() => {
      assert.equal(synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      }).status, "SYNCED");
      const prior = remoteHead(f);
      const next = synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      });
      assert.equal(next.status, "SYNCED");
      assert.equal(remoteHead(f), prior);
      assert.match(next.message, /no action necessary/);
    });
  } finally { f.dispose(); }
});

test("a true content conflict blocks without writing remote integration", () => {
  const f = fixture({ conflict: true });
  try {
    withTestModeAuth(() => {
      const prior = remoteHead(f);
      const result = synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      });
      assert.equal(result.status, "CONFLICT");
      assert.equal(remoteHead(f), prior);
    });
  } finally { f.dispose(); }
});

test("unapproved Lovable overlay drift fails closed before a push", () => {
  const f = fixture({ unapprovedOverlay: true });
  try {
    withTestModeAuth(() => {
      const prior = remoteHead(f);
      const result = synchronize({
        repoDir: f.clone, mode: "apply",
        mainBranch: f.mainBranch, integrationBranch: f.integrationBranch,
      });
      assert.equal(result.status, "CONFLICT");
      assert.deepEqual(result.unexpected_paths, ["src/rogue.ts"]);
      assert.equal(remoteHead(f), prior);
    });
  } finally { f.dispose(); }
});

test("Git push rejects a stale candidate without force", () => {
  const f = fixture({ mainBranch: MAIN_BRANCH, integrationBranch: INTEGRATION_BRANCH });
  try {
    withProductionActivate(() => {
      run(f.clone, "fetch", "origin", INTEGRATION_BRANCH);
      const previous = remoteHead(f);
      // Another Lovable writer advances the tracked remote before the stale push.
      run(f.clone, "checkout", INTEGRATION_BRANCH);
      write(f.clone, ".lovable/north-star.md", "another writer\n");
      commit(f.clone, "concurrent lovable edit");
      run(f.clone, "push", "origin", INTEGRATION_BRANCH);
      const next = remoteHead(f);
      assert.notEqual(next, previous);
      // A stale commit based on the earlier tip cannot overwrite the new tip.
      run(f.clone, "checkout", "--detach", previous);
      write(f.clone, ".lovable/plan.md", "old-branch attempt\n");
      commit(f.clone, "stale attempt");
      assert.throws(() => run(f.clone, "push", "origin",
        "HEAD:refs/heads/" + INTEGRATION_BRANCH));
      assert.equal(remoteHead(f), next);
    });
  } finally { f.dispose(); }
});

test("R12 preserves reviewed evidence without granting directory ownership", () => {
  for (const file of [
    "r12-oct27-before-snapshot/sec_filings_all.csv",
    "r12-final-continuation-dec07-stopped/invocations.json",
    "r12.3-containment-deployment/summary.json",
  ]) {
    const path = "docs/release/" + file;
    assert.equal(isLovableExecutionEvidence(path), true, path);
    assert.equal(isPermittedIntegrationOverlay(path), true, path);
    assert.equal(isApprovedLovableOverlay(path), false, path);
  }
  for (const file of [
    "r12-oct27-before-snapshot/other.csv",
    "r12.3-containment-deployment/handler.ts",
    "r12.3-containment-deployment/extra/summary.json",
    "r12-future/summary.json",
    "manifests/r12.3-containment-deployment/summary.json",
  ]) {
    assert.equal(isPermittedIntegrationOverlay("docs/release/" + file), false, file);
  }
});

test("post-sync continuity drift uses a validated candidate and preserves evidence", () => {
  const f = fixture();
  try {
    const opts = { repoDir: f.clone, mainBranch: f.mainBranch, integrationBranch: f.integrationBranch };
    write(f.clone, "docs/SESSION_HANDOFF.md", "canonical");
    write(f.clone, "docs/CHANGELOG.md", "approved");
    commit(f.clone, "canonical docs");
    run(f.clone, "push", "origin", "HEAD:refs/heads/" + f.mainBranch);
    run(f.clone, "checkout", f.integrationBranch);
    run(f.clone, "merge", "--no-edit", MAIN_BRANCH);
    write(f.clone, "docs/SESSION_HANDOFF.md", "integration handoff");
    write(f.clone, "docs/CHANGELOG.md", "integration notes");
    const evidence = "docs/release/r12.3-containment-deployment/summary.json";
    write(f.clone, evidence, "{}");
    commit(f.clone, "managed report after sync");
    run(f.clone, "push", "origin", f.integrationBranch);
    run(f.clone, "checkout", MAIN_BRANCH);
    withTestModeAuth(() => {
      const before = remoteHead(f);
      const check = synchronize({ ...opts, mode: "check" });
      assert.equal(check.status, "BEHIND", check.message);
      assert.equal(remoteHead(f), before);
      const applied = synchronize({ ...opts, mode: "apply" });
      assert.equal(applied.status, "SYNCED", applied.message);
      const head = remoteHead(f);
      assert.equal(run(f.clone, "show", head + ":docs/SESSION_HANDOFF.md"), "canonical");
      assert.equal(run(f.clone, "show", head + ":docs/CHANGELOG.md"), "approved");
      assert.equal(run(f.clone, "show", head + ":" + evidence), "{}");
      assert.equal(synchronize({ ...opts, mode: "check" }).status, "SYNCED");
    });
  } finally {
    f.dispose();
  }
});
