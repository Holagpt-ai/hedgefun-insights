import { lateSessionContinuationCandidateKey } from "@/lib/am-inbox/late-session-candidate-key";
import { matchPennyContinuationBadgesToAmInbox } from "@/lib/am-inbox/penny-continuation-badge-match";
import type {
  AmInboxLateSessionView,
  AmInboxLateSessionCandidate,
} from "@/lib/am-inbox/late-session-continuation-types";
import type {
  AmInboxPennyBadgeMatchTarget,
  PennyAmInboxBadgePayload,
  PennyContinuationWorkflowHandoff,
} from "@/lib/am-inbox/penny-continuation-workflow-types";

export type AmInboxLateSessionCandidateWithPenny = AmInboxLateSessionCandidate & {
  pennyContinuationBadge?: PennyAmInboxBadgePayload | null;
};

function toMatchTargets(
  candidates: readonly AmInboxLateSessionCandidate[],
): AmInboxPennyBadgeMatchTarget[] {
  return candidates.map((entry) => ({
    candidateKey: lateSessionContinuationCandidateKey({
      symbol: entry.context.symbol,
      sourceSessionDate: entry.context.sourceSessionDate,
    }),
    symbol: entry.context.symbol,
    sourceSessionDate: entry.context.sourceSessionDate,
    expiryState: entry.context.expiryState,
    sourceCategories: entry.sourceCategories,
    securityId: entry.context.securityId,
  }));
}

function attachBadges(
  candidates: readonly AmInboxLateSessionCandidate[],
  badgeByKey: ReadonlyMap<string, PennyAmInboxBadgePayload>,
): AmInboxLateSessionCandidateWithPenny[] {
  return candidates.map((entry) => {
    const key = lateSessionContinuationCandidateKey({
      symbol: entry.context.symbol,
      sourceSessionDate: entry.context.sourceSessionDate,
    });
    const badge = badgeByKey.get(key);
    return badge ? { ...entry, pennyContinuationBadge: badge } : entry;
  });
}

export function enrichAmInboxLateSessionViewWithPennyHandoffs(
  view: AmInboxLateSessionView,
  handoffs: readonly PennyContinuationWorkflowHandoff[],
): AmInboxLateSessionView & {
  candidates: readonly AmInboxLateSessionCandidateWithPenny[];
  qualifiedCandidates: readonly AmInboxLateSessionCandidateWithPenny[];
} {
  const pool = [...view.candidates, ...view.qualifiedCandidates];
  const targets = toMatchTargets(pool);
  const match = matchPennyContinuationBadgesToAmInbox({
    handoffs,
    candidates: targets,
    amSessionDate: view.asOfSessionDate,
  });
  const badgeByKey = new Map<string, PennyAmInboxBadgePayload>();
  for (const attachment of match.attachments) {
    badgeByKey.set(attachment.matchedCandidateKey, attachment.badge);
  }
  return {
    ...view,
    candidates: attachBadges(view.candidates, badgeByKey),
    qualifiedCandidates: attachBadges(view.qualifiedCandidates, badgeByKey),
  };
}