import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canReclaimDeletionProcessing, subjectFingerprint } from "./deletion-process.ts";

Deno.test("subjectFingerprint is stable", async () => {
  const a = await subjectFingerprint("user-1");
  const b = await subjectFingerprint("user-1");
  assertEquals(a, b);
  assertEquals(a.length, 64);
});

Deno.test("canReclaimDeletionProcessing allows stale processing", () => {
  const now = Date.parse("2026-12-05T12:00:00.000Z");
  assertEquals(
    canReclaimDeletionProcessing(
      { status: "processing", processing_started_at: "2026-12-05T11:30:00.000Z" },
      now,
    ),
    true,
  );
  assertEquals(
    canReclaimDeletionProcessing(
      { status: "processing", processing_started_at: "2026-12-05T11:55:00.000Z" },
      now,
    ),
    false,
  );
});