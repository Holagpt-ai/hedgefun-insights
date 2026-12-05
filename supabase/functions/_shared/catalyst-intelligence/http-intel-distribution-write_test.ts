import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleCatalystIntelRequest } from "./http.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV,
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
} from "./intel-distribution-post-collector.ts";
import { intelDistributionPublicWriteClientForBot } from "./intel-distribution-public-write.ts";
import { createMemoryStore } from "./persistence.ts";
import type { BotConfig } from "./types.ts";

const SYNC_SECRET = "test-sync-secret-distribution";

Deno.test("http — news collector attaches dry-run distribution telemetry without upsert", async () => {
  const upsertCalls: number[] = [];
  const store = createMemoryStore();
  const botConfig: BotConfig = {
    bot: "news",
    enabled: true,
    batchLimit: 5,
    concurrency: 1,
    pollIntervalSeconds: 60,
  };
  const env = (key: string) => {
    if (key === "SYNC_SECRET") return SYNC_SECRET;
    if (key === "CATALYST_INTEL_NEWS_ENABLED") return "true";
    if (key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV) return "true";
    if (key === CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV) return "true";
    if (key === "CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED") return "true";
    return undefined;
  };

  const req = new Request("https://example.test/run", {
    method: "POST",
    headers: { Authorization: `Bearer ${SYNC_SECRET}` },
    body: "{}",
  });

  const mockWriteClient = {
    from: () => ({
      select: () => ({
        in: async () => ({ data: [], error: null }),
      }),
      upsert: async () => {
        upsertCalls.push(1);
        return { error: null, count: 0 };
      },
    }),
  };

  const res = await handleCatalystIntelRequest(req, {
    bot: "news",
    env,
    store: {
      ...store,
      async getBotConfig() {
        return botConfig;
      },
    },
    publicDistributionWriteClient: mockWriteClient,
    fetchImpl: async () => new Response("", { status: 404 }),
  });
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.ok, true);
  assertEquals(upsertCalls.length, 0);
  assertEquals(body.run?.observability?.intel_distribution_dry_run?.mode, "dry_run");
});

Deno.test("http — sec collector never receives distribution write client", () => {
  const client = {
    from: () => ({
      select: () => ({ in: async () => ({ data: [], error: null }) }),
      upsert: async () => ({ error: null, count: 0 }),
    }),
  };
  assertEquals(intelDistributionPublicWriteClientForBot("sec", client), null);
  assertEquals(intelDistributionPublicWriteClientForBot("news", client), client);
});