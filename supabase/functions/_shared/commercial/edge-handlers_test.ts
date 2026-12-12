import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { mapRpcResult } from "./payment-event-processor.ts";

Deno.test("mapRpcResult marks unresolved user as retryable error", () => {
  const result = mapRpcResult({ outcome: "error", code: "unresolved_user" });
  assertEquals(result.outcome, "error");
  if (result.outcome === "error") {
    assertEquals(result.retryable, true);
  }
});

Deno.test("mapRpcResult applied is not error", () => {
  assertEquals(mapRpcResult({ outcome: "applied" }).outcome, "applied");
});