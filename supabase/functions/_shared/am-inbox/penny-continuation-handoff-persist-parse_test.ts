import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { classifyPennyHandoffUpsertRpcBody } from "./penny-continuation-handoff-persist-parse.ts";

Deno.test("penny persist parse — HTTP 200 with applied false is not success", () => {
  const out = classifyPennyHandoffUpsertRpcBody(200, {
    ok: true,
    result: { applied: false, reason: "stale_generation" },
  });
  assertEquals(out.status, "not_applied");
  if (out.status === "not_applied") assertEquals(out.reason, "stale_generation");
});

Deno.test("penny persist parse — already_current", () => {
  const out = classifyPennyHandoffUpsertRpcBody(200, {
    result: { applied: false, reason: "already_current" },
  });
  assertEquals(out.status, "not_applied");
  if (out.status === "not_applied") assertEquals(out.reason, "already_current");
});

Deno.test("penny persist parse — inserted", () => {
  const out = classifyPennyHandoffUpsertRpcBody(200, {
    result: { applied: true, reason: "inserted" },
  });
  assertEquals(out.status, "applied");
  if (out.status === "applied") assertEquals(out.reason, "inserted");
});