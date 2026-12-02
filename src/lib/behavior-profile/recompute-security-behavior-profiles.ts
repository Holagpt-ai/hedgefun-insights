import type {
  BehaviorProfileCandidate,
  BehaviorProfileRepository,
} from "@/lib/behavior-profile/behavior-profile-repository";
import {
  profileNeedsRecompute,
  recomputeSecurityBehaviorProfile,
  type BehaviorProfileSourceReader,
} from "@/lib/behavior-profile/recompute-behavior-profile";
import type { SecurityId } from "@/types/security-identity";

export const BEHAVIOR_PROFILE_DEFAULT_BATCH_SIZE = 50;

export interface RecomputeSecurityBehaviorProfilesInput {
  profiles: BehaviorProfileRepository;
  source: BehaviorProfileSourceReader;
  afterSecurityId?: SecurityId | null;
  batchSize?: number;
  force?: boolean;
  computedAt?: string;
}

export interface RecomputeSecurityBehaviorProfilesResult {
  processed: number;
  recomputed: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  done: boolean;
  nextAfterSecurityId: SecurityId | null;
  lastSecurityId: SecurityId | null;
  failures: Array<{ securityId: SecurityId; error: string }>;
  stoppedOnFailure: boolean;
  resumeSecurityId: SecurityId | null;
}

function shouldRecompute(candidate: BehaviorProfileCandidate, force: boolean): boolean {
  return profileNeedsRecompute({
    candidateMaxHistoryDate: candidate.maxHistoryDate,
    candidateMaxEpisodeDate: candidate.maxEpisodeDate,
    storedLatestHistoryDate: candidate.profileLatestHistoryDate,
    storedLatestEpisodeDate: candidate.profileLatestEpisodeDate,
    storedProfileVersion: candidate.profileVersion,
    candidateForwardOutcomeD1Count: candidate.forwardOutcomeD1Count,
    candidateForwardOutcomeD5Count: candidate.forwardOutcomeD5Count,
    storedForwardOutcomeD1Count: candidate.profileForwardOutcomeD1Count,
    storedForwardOutcomeD5Count: candidate.profileForwardOutcomeD5Count,
    force,
  });
}

export async function recomputeSecurityBehaviorProfiles(
  input: RecomputeSecurityBehaviorProfilesInput,
): Promise<RecomputeSecurityBehaviorProfilesResult> {
  const batchSize = Math.min(Math.max(input.batchSize ?? BEHAVIOR_PROFILE_DEFAULT_BATCH_SIZE, 1), 500);
  const afterSecurityId = input.afterSecurityId ?? null;
  const candidates = await input.profiles.listRecomputeCandidates(afterSecurityId, batchSize);
  if (candidates.length === 0) {
    return {
      processed: 0,
      recomputed: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      done: true,
      nextAfterSecurityId: null,
      lastSecurityId: afterSecurityId,
      failures: [],
      stoppedOnFailure: false,
      resumeSecurityId: null,
    };
  }

  let recomputed = 0;
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const failures: Array<{ securityId: SecurityId; error: string }> = [];
  let lastSecurityId: SecurityId | null = null;
  let lastAdvanceSecurityId: SecurityId | null = null;
  let examined = 0;
  let stoppedOnFailure = false;
  let resumeSecurityId: SecurityId | null = null;
  for (const candidate of candidates) {
    lastSecurityId = candidate.securityId;
    examined += 1;
    if (!shouldRecompute(candidate, input.force === true)) {
      skipped += 1;
      lastAdvanceSecurityId = candidate.securityId;
      continue;
    }
    const isCreate = candidate.profileComputedAt == null;
    try {
      await recomputeSecurityBehaviorProfile({
        securityId: candidate.securityId,
        profiles: input.profiles,
        source: input.source,
        computedAt: input.computedAt,
      });
      recomputed += 1;
      if (isCreate) created += 1;
      else updated += 1;
      lastAdvanceSecurityId = candidate.securityId;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ securityId: candidate.securityId, error: message });
      stoppedOnFailure = true;
      resumeSecurityId = candidate.securityId;
      break;
    }
  }

  const exhausted = candidates.length < batchSize;
  const done = exhausted && !stoppedOnFailure;
  const nextAfterSecurityId = done
    ? null
    : stoppedOnFailure
      ? lastAdvanceSecurityId ?? afterSecurityId
      : lastSecurityId;
  return {
    processed: examined,
    recomputed,
    created,
    updated,
    skipped,
    failed,
    done,
    nextAfterSecurityId,
    lastSecurityId,
    failures,
    stoppedOnFailure,
    resumeSecurityId,
  };
}
