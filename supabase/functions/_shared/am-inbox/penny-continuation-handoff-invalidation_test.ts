import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { pennyHandoffRevocationSymbolsFromIntegration } from "./penny-continuation-handoff-invalidation.ts";
import type { PennyContinuationIntegrationResult } from "../screeners/penny-continuation-integration-types.ts";

Deno.test("penny invalidation — revoke only with invalidation reasons", () => {
  const integration: PennyContinuationIntegrationResult = {
    integration_version: "penny_continuation_integration_v1",
    model_version: "penny_continuation_v1",
    evaluatedAt: new Date().toISOString(),
    sessionDate: "2026-12-05",
    context: {
      dataDeliveryPolicy: "documented_delayed",
      verifiedExpectedProviderDelayMs: 900_000,
      observationGenerationId: "gen-1",
    },
    rankedQualified: [],
    badges: [],
    rejections: [{
      symbol: "PNY",
      adapterReasons: [],
      result: {
        continuationQualified: false,
        reasons: ["CATALYST_INVALIDATED"],
      } as PennyContinuationIntegrationResult["rejections"][0]["result"],
    }],
    duplicateSymbolsSkipped: [],
    workflowHandoffReady: {
      radarEmphasis: false,
      amInboxBadge: false,
      watchlistSymbol: false,
      catalystSymbol: false,
      historicalIntelligence: false,
    },
  };
  assertEquals(pennyHandoffRevocationSymbolsFromIntegration(integration), ["PNY"]);
});

Deno.test("penny invalidation — missing from candidate set does not revoke", () => {
  const integration: PennyContinuationIntegrationResult = {
    integration_version: "penny_continuation_integration_v1",
    model_version: "penny_continuation_v1",
    evaluatedAt: new Date().toISOString(),
    sessionDate: "2026-12-05",
    context: {
      dataDeliveryPolicy: "documented_delayed",
      verifiedExpectedProviderDelayMs: 900_000,
      observationGenerationId: "gen-1",
    },
    rankedQualified: [],
    badges: [],
    rejections: [],
    duplicateSymbolsSkipped: [],
    workflowHandoffReady: {
      radarEmphasis: false,
      amInboxBadge: false,
      watchlistSymbol: false,
      catalystSymbol: false,
      historicalIntelligence: false,
    },
  };
  assertEquals(pennyHandoffRevocationSymbolsFromIntegration(integration), []);
});