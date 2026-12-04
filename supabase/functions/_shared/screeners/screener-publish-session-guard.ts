/**
 * Refuse atomic screener publication when the equities session kind at publish time
 * differs from the observation captured at generation start (ISS-034 Dec 4 safeguard).
 * Prevents pre-market evaluation from publishing as regular-session freshness after
 * opening-bell or CPU-delayed finalization.
 */

import { isLiveSurveillanceSessionKind } from "./screener-session.ts";
import {
  resolveSyncSessionKind,
  type SyncSessionKind,
} from "./session-sync-context.ts";

export type ScreenerPublishSessionRefusal =
  | {
    refuse: true;
    reason: "session_kind_drift";
    observation_session_kind: SyncSessionKind;
    publish_session_kind: SyncSessionKind;
  }
  | { refuse: false };

export function assessScreenerPublishSessionKind(input: {
  observationSessionKind: SyncSessionKind;
  publishNowMs: number;
}): ScreenerPublishSessionRefusal {
  const publishKind = resolveSyncSessionKind(input.publishNowMs);
  if (!isLiveSurveillanceSessionKind(publishKind)) {
    return { refuse: false };
  }
  if (!isLiveSurveillanceSessionKind(input.observationSessionKind)) {
    return { refuse: false };
  }
  if (input.observationSessionKind === publishKind) {
    return { refuse: false };
  }
  return {
    refuse: true,
    reason: "session_kind_drift",
    observation_session_kind: input.observationSessionKind,
    publish_session_kind: publishKind,
  };
}