import {
  parseOptionalUuidCursor,
  parseStrictPositiveInt,
  readHistoricalDerivedExecutionId,
} from "@/lib/historical-derived/historical-derived-execution-contract";

export const EPISODE_LINK_BATCH_SIZE_MIN = 1;
export const EPISODE_LINK_BATCH_SIZE_MAX = 500;
export const EPISODE_LINK_CANDIDATE_PAGE_MIN = 1;
export const EPISODE_LINK_CANDIDATE_PAGE_MAX = 5000;
export const EPISODE_LINK_MAX_SECURITIES_MIN = 1;
export const EPISODE_LINK_MAX_SECURITIES_MAX = 100_000;
export const EPISODE_LINK_MAX_CANDIDATE_PAGES_MIN = 1;
export const EPISODE_LINK_MAX_CANDIDATE_PAGES_MAX = 10_000;

export interface EpisodeEventLinkRunnerConfig {
  linkBatchSize: number;
  candidatePageSize: number;
  maxSecurities: number | null;
  maxCandidatePages: number;
  afterSecurityId: string | null;
  executionId: string | null;
}

export function parseEpisodeEventLinkRunnerConfig(
  env: NodeJS.Dict<string> = process.env,
): EpisodeEventLinkRunnerConfig {
  const linkBatchSize = parseStrictPositiveInt(
    env.EPISODE_LINK_BATCH_SIZE,
    "EPISODE_LINK_BATCH_SIZE",
    EPISODE_LINK_BATCH_SIZE_MIN,
    EPISODE_LINK_BATCH_SIZE_MAX,
    50,
  );
  const candidatePageSize = parseStrictPositiveInt(
    env.EPISODE_LINK_CANDIDATE_PAGE,
    "EPISODE_LINK_CANDIDATE_PAGE",
    EPISODE_LINK_CANDIDATE_PAGE_MIN,
    EPISODE_LINK_CANDIDATE_PAGE_MAX,
    500,
  );
  const maxCandidatePages = parseStrictPositiveInt(
    env.EPISODE_LINK_MAX_CANDIDATE_PAGES,
    "EPISODE_LINK_MAX_CANDIDATE_PAGES",
    EPISODE_LINK_MAX_CANDIDATE_PAGES_MIN,
    EPISODE_LINK_MAX_CANDIDATE_PAGES_MAX,
    10_000,
  );
  const maxSecuritiesRaw = env.EPISODE_LINK_MAX_SECURITIES;
  const maxSecurities = maxSecuritiesRaw === undefined || maxSecuritiesRaw.trim() === ""
    ? null
    : parseStrictPositiveInt(
      maxSecuritiesRaw,
      "EPISODE_LINK_MAX_SECURITIES",
      EPISODE_LINK_MAX_SECURITIES_MIN,
      EPISODE_LINK_MAX_SECURITIES_MAX,
      0,
    );

  return {
    linkBatchSize,
    candidatePageSize,
    maxSecurities,
    maxCandidatePages,
    afterSecurityId: parseOptionalUuidCursor(
      env.EPISODE_LINK_AFTER_SECURITY_ID,
      "EPISODE_LINK_AFTER_SECURITY_ID",
    ),
    executionId: readHistoricalDerivedExecutionId(env),
  };
}