import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV,
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
  INTEL_DISTRIBUTION_BATCH_SIZE,
  runPostCollectorIntelDistribution,
} from "./intel-distribution-post-collector.ts";
import { createMemoryStore } from "./persistence.ts";

Deno.test("post-collector distribution disabled by default", async () => {
  const out = await runPostCollectorIntelDistribution({
    store: createMemoryStore(),
    eventIds: ["evt-1"],
    env: () => undefined,
    now: new Date("2026-12-05T15:00:00.000Z"),
  });
  assertEquals(out, null);
});

Deno.test("post-collector distribution processes more than one batch window", async () => {
  const ids = Array.from({ length: INTEL_DISTRIBUTION_BATCH_SIZE + 3 }, (_, i) => `evt-${i}`);
  const out = await runPostCollectorIntelDistribution({
    store: createMemoryStore(),
    eventIds: ids,
    env: (key) => key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV ? "true" : undefined,
    now: new Date("2026-12-05T15:00:00.000Z"),
  });
  assertEquals(out?.total_event_ids, ids.length);
  assertEquals((out?.batches as unknown[])?.length, 2);
  assertEquals(out?.entrypoint, "runPostCollectorIntelDistribution");
});

Deno.test("post-collector writes remain blocked without operator authorization", async () => {
  const prevOp = Deno.env.get(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
  const prevWrites = Deno.env.get("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED");
  Deno.env.set("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED", "true");
  try {
    const out = await runPostCollectorIntelDistribution({
      store: createMemoryStore(),
      eventIds: ["evt-1"],
      env: (key) =>
        key === "CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED" ? "true" : undefined,
      now: new Date("2026-12-05T15:00:00.000Z"),
    });
    assertEquals(out?.mode, "dry_run");
    assertEquals(out?.upserted, 0);
  } finally {
    if (prevOp === undefined) Deno.env.delete(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
    else Deno.env.set(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV, prevOp);
    if (prevWrites === undefined) Deno.env.delete("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED");
    else Deno.env.set("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED", prevWrites);
  }
});