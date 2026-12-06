import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "./penny-publisher-verified-evidence-contract.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK as SRC_BLOCK } from "../../../../src/lib/radar/penny-publisher-verified-evidence.ts";

Deno.test("Edge contract matches Fly producer promotion_reason block key", () => {
  assertEquals(PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK, "penny_publisher_verified_evidence");
  assertEquals(SRC_BLOCK, PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK);
});