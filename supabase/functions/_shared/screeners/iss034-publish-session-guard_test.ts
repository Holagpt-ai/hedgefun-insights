import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { assessScreenerPublishSessionKind } from "./screener-publish-session-guard.ts";

/** 2026-12-04 ~09:25 ET pre-market (14:25 UTC class window). */
const PM_MS = Date.parse("2026-12-04T14:25:00.000Z");
/** 2026-12-04 ~09:40 ET regular session (14:40 UTC). */
const RTH_MS = Date.parse("2026-12-04T14:40:00.000Z");

Deno.test("ISS-034: refuses publish when observation pre-market but wall clock is market", () => {
  const result = assessScreenerPublishSessionKind({
    observationSessionKind: "pre-market",
    publishNowMs: RTH_MS,
  });
  assertEquals(result.refuse, true);
  if (!result.refuse) return;
  assertEquals(result.reason, "session_kind_drift");
  assertEquals(result.observation_session_kind, "pre-market");
  assertEquals(result.publish_session_kind, "market");
});

Deno.test("ISS-034: allows publish when observation and publish share session kind", () => {
  const same = assessScreenerPublishSessionKind({
    observationSessionKind: "pre-market",
    publishNowMs: PM_MS,
  });
  assertEquals(same.refuse, false);
  const rth = assessScreenerPublishSessionKind({
    observationSessionKind: "market",
    publishNowMs: RTH_MS,
  });
  assertEquals(rth.refuse, false);
});