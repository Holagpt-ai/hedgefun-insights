import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE,
} from "./equity-session-control.ts";
import {
  radarTapeExpectedAt,
  resolveRadarTapeSession,
} from "./radar-tape-session.ts";

const ACTIVE = {
  ownerAuthorized: true,
  exchangeEffectiveDate: CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE,
  providerOvernightConfirmed: true,
};

const DEC6_SUN_2100_ET = Date.parse("2026-12-07T02:00:00.000Z");
const MON_OVERNIGHT_0200_ET = Date.parse("2026-12-08T07:00:00.000Z");
const MON_PREMARKET_0400_ET = Date.parse("2026-12-08T09:00:00.000Z");
const MON_RTH = Date.parse("2026-12-08T15:00:00.000Z");
const FRI_MAINT_2030_ET = Date.parse("2026-12-12T01:30:00.000Z");
const SAT_NOON_ET = Date.parse("2026-12-12T17:00:00.000Z");

Deno.test("R07: inactive 23×5 leaves overnight tape off", () => {
  assertEquals(radarTapeExpectedAt(MON_OVERNIGHT_0200_ET, []), false);
});

Deno.test("R07: active overnight expects tape only when pipeline ready", () => {
  const ctx = { activation: ACTIVE, overnightPipelineReady: false };
  assertEquals(radarTapeExpectedAt(DEC6_SUN_2100_ET, [], ctx), false);
  const ready = { activation: ACTIVE, overnightPipelineReady: true };
  assertEquals(radarTapeExpectedAt(DEC6_SUN_2100_ET, [], ready), true);
  assertEquals(
    resolveRadarTapeSession(DEC6_SUN_2100_ET, [], ready).liveSessionKey,
    "2026-12-07:overnight",
  );
});

Deno.test("R07: Sunday 21:00 maps to Monday trade date", () => {
  const ready = { activation: ACTIVE, overnightPipelineReady: true };
  const snap = resolveRadarTapeSession(DEC6_SUN_2100_ET, [], ready);
  assertEquals(snap.liveSessionKey?.startsWith("2026-12-07:"), true);
});

Deno.test("R07: premarket and RTH tape expected under active flags", () => {
  const ready = { activation: ACTIVE, overnightPipelineReady: true };
  assertEquals(radarTapeExpectedAt(MON_PREMARKET_0400_ET, [], ready), true);
  assertEquals(radarTapeExpectedAt(MON_RTH, [], ready), true);
});

Deno.test("R07: maintenance pause and weekend tape off", () => {
  const ready = { activation: ACTIVE, overnightPipelineReady: true };
  assertEquals(radarTapeExpectedAt(FRI_MAINT_2030_ET, [], ready), false);
  assertEquals(radarTapeExpectedAt(SAT_NOON_ET, [], ready), false);
});

Deno.test("R07: overnight phase suppresses silent entitlement downgrade flag", () => {
  const ready = { activation: ACTIVE, overnightPipelineReady: true };
  assertEquals(
    resolveRadarTapeSession(MON_OVERNIGHT_0200_ET, [], ready)
      .suppressSilentEntitlementDowngrade,
    true,
  );
  assertEquals(
    resolveRadarTapeSession(MON_RTH, [], ready).suppressSilentEntitlementDowngrade,
    false,
  );
});