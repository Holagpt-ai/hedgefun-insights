/**
 * Radar WebSocket tape expectation — aligned with equity-session-control (Batch 215/221).
 * Worker and tests import this module; legacy 04:00–20:00 radar kinds remain when
 * 23×5 overnight is inactive.
 */

import type { CalendarExceptionRow } from "./session-schedule.ts";
import {
  EQUITY_23X5_DISABLED,
  OVERNIGHT_SCANNER_PIPELINE_READY,
  read23x5Activation,
  resolveEquitySession,
  type Equity23x5Activation,
} from "./equity-session-control.ts";

export type RadarTapeSessionContext = {
  activation: Equity23x5Activation;
  overnightPipelineReady: boolean;
};

export function defaultRadarTapeSessionContext(
  env?: (key: string) => string | undefined,
): RadarTapeSessionContext {
  const read = env ?? (() => undefined);
  return {
    activation: read23x5Activation(read),
    overnightPipelineReady: OVERNIGHT_SCANNER_PIPELINE_READY,
  };
}

export function resolveRadarTapeSession(
  ms: number,
  exceptions: CalendarExceptionRow[] | null,
  ctx: RadarTapeSessionContext = {
    activation: EQUITY_23X5_DISABLED,
    overnightPipelineReady: OVERNIGHT_SCANNER_PIPELINE_READY,
  },
): {
  tapeExpected: boolean;
  liveSessionKey: string | null;
  equityPhase: string;
  scanEligible: boolean;
  suppressSilentEntitlementDowngrade: boolean;
} {
  const state = resolveEquitySession({
    nowMs: ms,
    exceptions,
    activation: ctx.activation,
    overnightPipelineReady: ctx.overnightPipelineReady,
  });
  if (!state) {
    return {
      tapeExpected: false,
      liveSessionKey: null,
      equityPhase: "unknown",
      scanEligible: false,
      suppressSilentEntitlementDowngrade: false,
    };
  }
  const livePhases = new Set(["pre-market", "market", "after-hours", "overnight"]);
  const tapeExpected = livePhases.has(state.phase) && state.scanEligible;
  const tradeDate = state.tradeDate ?? state.etDate;
  const liveSessionKey = tapeExpected
    ? `${tradeDate}:${state.phase === "overnight" ? "overnight" : state.legacySessionKind}`
    : null;
  return {
    tapeExpected,
    liveSessionKey,
    equityPhase: state.phase,
    scanEligible: state.scanEligible,
    suppressSilentEntitlementDowngrade: state.phase === "overnight",
  };
}

export function radarTapeExpectedAt(
  ms: number,
  exceptions: CalendarExceptionRow[] | null,
  ctx?: RadarTapeSessionContext,
): boolean {
  return resolveRadarTapeSession(ms, exceptions, ctx).tapeExpected;
}

export function radarLiveTapeSessionKey(
  ms: number,
  exceptions: CalendarExceptionRow[] | null,
  ctx?: RadarTapeSessionContext,
): string | null {
  return resolveRadarTapeSession(ms, exceptions, ctx).liveSessionKey;
}