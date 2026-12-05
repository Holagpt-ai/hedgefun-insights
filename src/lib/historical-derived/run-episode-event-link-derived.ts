import { applyEventReactionLinkBatch } from "@/lib/episode-event-linkage/bridge-catalyst-corporate-batch";
import { corporateEventFromRow } from "@/lib/episode-event-linkage/corporate-event-record";
import { linkEpisodesForSecurityWithAudit } from "@/lib/episode-event-linkage/episode-event-linker";
import {
  nextExclusiveResumeCursor,
  securitiesAttemptedCount,
} from "@/lib/historical-derived/derived-runner-continuation";
import type { EpisodeEventLinkRunnerConfig } from "@/lib/historical-derived/episode-event-link-runner-config";
import {
  buildHistoricalDerivedSummary,
  logDerivedEvent,
  sanitizeDerivedError,
  type HistoricalDerivedRunCounters,
  type HistoricalDerivedStopReason,
} from "@/lib/historical-derived/historical-derived-execution-contract";
import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";
import type { MarketBehaviorEpisode, SecurityDailyHistory } from "@/types/security-intelligence";
import type { SecurityId } from "@/types/security-identity";

function mapEpisode(row: Record<string, unknown>): MarketBehaviorEpisode {
  return {
    episodeId: String(row.episode_id),
    securityId: String(row.security_id),
    episodeStart: String(row.episode_start),
    episodeEnd: typeof row.episode_end === "string" ? row.episode_end : null,
    observedSymbol: typeof row.observed_symbol === "string" ? row.observed_symbol : null,
    direction: row.direction as MarketBehaviorEpisode["direction"],
    tier: row.tier as MarketBehaviorEpisode["tier"],
    startPrice: row.start_price === null ? null : Number(row.start_price),
    highPrice: row.high_price === null ? null : Number(row.high_price),
    lowPrice: row.low_price === null ? null : Number(row.low_price),
    endPrice: row.end_price === null ? null : Number(row.end_price),
    maxPositiveMovePct: row.max_positive_move_pct === null ? null : Number(row.max_positive_move_pct),
    maxNegativeMovePct: row.max_negative_move_pct === null ? null : Number(row.max_negative_move_pct),
    volume: row.volume === null ? null : Number(row.volume),
    dollarVolume: row.dollar_volume === null ? null : Number(row.dollar_volume),
    rvol: row.rvol === null ? null : Number(row.rvol),
    floatTurnover: row.float_turnover === null ? null : Number(row.float_turnover),
    haltCount: row.halt_count === null ? null : Number(row.halt_count),
    closeStrength: row.close_strength === null ? null : Number(row.close_strength),
    detectedBy: typeof row.detected_by === "string" ? row.detected_by : null,
    origin: row.origin as MarketBehaviorEpisode["origin"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    source: typeof row.source === "string" ? row.source : null,
    sourceAsOf: typeof row.source_as_of === "string" ? row.source_as_of : null,
    fetchedAt: typeof row.fetched_at === "string" ? row.fetched_at : null,
    computedAt: typeof row.computed_at === "string" ? row.computed_at : null,
    quality: row.quality as MarketBehaviorEpisode["quality"],
    freshness: row.freshness as MarketBehaviorEpisode["freshness"],
    provenance: row.provenance as MarketBehaviorEpisode["provenance"],
  };
}

function mapDaily(row: Record<string, unknown>): SecurityDailyHistory {
  return {
    securityId: String(row.security_id),
    sessionDate: String(row.session_date).slice(0, 10),
    observedSymbol: typeof row.observed_symbol === "string" ? row.observed_symbol : null,
    exchange: typeof row.exchange === "string" ? row.exchange : null,
    open: row.open === null ? null : Number(row.open),
    high: row.high === null ? null : Number(row.high),
    low: row.low === null ? null : Number(row.low),
    close: row.close === null ? null : Number(row.close),
    volume: row.volume === null ? null : Number(row.volume),
    dollarVolume: row.dollar_volume === null ? null : Number(row.dollar_volume),
    previousClose: row.previous_close === null ? null : Number(row.previous_close),
    movePct: row.move_pct === null ? null : Number(row.move_pct),
    source: typeof row.source === "string" ? row.source : null,
    sourceAsOf: typeof row.source_as_of === "string" ? row.source_as_of : null,
    fetchedAt: typeof row.fetched_at === "string" ? row.fetched_at : null,
    computedAt: typeof row.computed_at === "string" ? row.computed_at : null,
    quality: row.quality as SecurityDailyHistory["quality"],
    freshness: row.freshness as SecurityDailyHistory["freshness"],
    provenance: row.provenance as SecurityDailyHistory["provenance"],
  };
}

async function listCandidatePage(
  bridge: HistoricalBridgeClient,
  after: string | null,
  limit: number,
): Promise<SecurityId[]> {
  const res = await bridge.call("behavior_profile_list_candidates", {
    after_security_id: after,
    page_limit: limit,
  });
  const rows = Array.isArray(res.result) ? res.result as Record<string, unknown>[] : [];
  return rows.map((row) => String(row.security_id) as SecurityId);
}

export interface EpisodeEventLinkDerivedRunResult {
  exitCode: number;
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
  detail: {
    episodesExamined: number;
    eventsExamined: number;
    linksWritten: number;
    outsideWindowRejects: number;
    wrongSecurityRejects: number;
    timestampRejects: number;
    otherRejects: number;
  };
}

export async function runEpisodeEventLinkDerived(input: {
  bridge: HistoricalBridgeClient;
  config: EpisodeEventLinkRunnerConfig;
  startedAt?: number;
  identityVerified?: boolean;
  campaignHaltObserved?: boolean | null;
  campaignHaltReason?: string | null;
}): Promise<EpisodeEventLinkDerivedRunResult> {
  const startedAt = input.startedAt ?? Date.now();
  const linkedAt = new Date().toISOString();
  const counters: HistoricalDerivedRunCounters = {
    batchesCompleted: 0,
    securitiesProcessed: 0,
    securitiesSkipped: 0,
    securitiesFailed: 0,
    recordsApplied: 0,
    recordsSkipped: 0,
    recordsGenerated: 0,
    recordsUnavailable: 0,
  };

  let listCursor: string | null = input.config.afterSecurityId;
  let lastCompletedExclusiveCursor: string | null = input.config.afterSecurityId;
  let resumeAfterSecurityId: string | null = input.config.afterSecurityId;
  let retrySecurityId: SecurityId | null = null;
  let done = false;
  let stopReason: HistoricalDerivedStopReason = "exhausted";
  const failedSecurityIds: SecurityId[] = [];
  const failureSamples: Array<{ securityId: SecurityId; error: string }> = [];
  let fatalError: unknown = null;

  let episodesExamined = 0;
  let eventsExamined = 0;
  let linksWritten = 0;
  let outsideWindowRejects = 0;
  let wrongSecurityRejects = 0;
  let timestampRejects = 0;
  let otherRejects = 0;
  let candidatePages = 0;

  const buildDetail = () => ({
    episodesExamined,
    eventsExamined,
    linksWritten,
    outsideWindowRejects,
    wrongSecurityRejects,
    timestampRejects,
    otherRejects,
  });

  const finish = (): EpisodeEventLinkDerivedRunResult => {
    const summary = buildHistoricalDerivedSummary({
      runner: "episode_event_link",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: input.identityVerified ?? true,
      done: fatalError ? false : done,
      stopReason: fatalError ? "fatal" : stopReason,
      resumeAfterSecurityId: done && !fatalError ? null : resumeAfterSecurityId,
      retrySecurityId,
      counters,
      failedSecurityIds,
      failureSamples,
      campaignHaltObserved: input.campaignHaltObserved ?? null,
      campaignHaltReason: input.campaignHaltReason ?? null,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: {
        linkBatchSize: input.config.linkBatchSize,
        candidatePageSize: input.config.candidatePageSize,
        maxSecurities: input.config.maxSecurities,
        maxCandidatePages: input.config.maxCandidatePages,
        afterSecurityId: input.config.afterSecurityId,
      },
      notes: [
        `episodes_examined=${episodesExamined}`,
        `events_examined=${eventsExamined}`,
        `links_written=${linksWritten}`,
      ],
    });
    logDerivedEvent(summary);
    const exitCode = fatalError ? 1 : counters.securitiesFailed > 0 ? 2 : 0;
    return { exitCode, summary, detail: buildDetail() };
  };

  try {
    while (candidatePages < input.config.maxCandidatePages) {
      const attempted = securitiesAttemptedCount({
        processed: counters.securitiesProcessed,
        skipped: counters.securitiesSkipped,
        failed: counters.securitiesFailed,
      });
      if (input.config.maxSecurities !== null && attempted >= input.config.maxSecurities) {
        stopReason = "max_securities";
        done = false;
        break;
      }

      const page = await listCandidatePage(
        input.bridge,
        listCursor,
        input.config.candidatePageSize,
      );
      if (page.length === 0) {
        done = true;
        stopReason = "exhausted";
        resumeAfterSecurityId = null;
        retrySecurityId = null;
        break;
      }

      candidatePages += 1;
      let stoppedOnFailure = false;

      for (const securityId of page) {
        const attemptedInLoop = securitiesAttemptedCount({
          processed: counters.securitiesProcessed,
          skipped: counters.securitiesSkipped,
          failed: counters.securitiesFailed,
        });
        if (input.config.maxSecurities !== null && attemptedInLoop >= input.config.maxSecurities) {
          stopReason = "max_securities";
          done = false;
          break;
        }

        try {
          const eventsRes = await input.bridge.call("corporate_event_list_for_security", {
            security_id: securityId,
            limit: 2000,
          });
          const eventRows = Array.isArray(eventsRes.result)
            ? eventsRes.result as Record<string, unknown>[]
            : [];
          if (eventRows.length === 0) {
            counters.securitiesSkipped += 1;
            lastCompletedExclusiveCursor = securityId;
            listCursor = securityId;
            const cursorUpdate = nextExclusiveResumeCursor(lastCompletedExclusiveCursor, null);
            resumeAfterSecurityId = cursorUpdate.resumeAfterSecurityId;
            continue;
          }

          const [dailyRows, episodeRows] = await Promise.all([
            input.bridge.fetchAllRows("historical_list_daily_history", { security_id: securityId }),
            input.bridge.fetchAllRows("historical_list_episodes", { security_id: securityId }),
          ]);
          const episodes = episodeRows.map(mapEpisode);
          const tradingSessionDates = dailyRows.map(mapDaily).map((row) => row.sessionDate).sort();
          const events = eventRows.map(corporateEventFromRow);

          episodesExamined += episodes.length;
          eventsExamined += events.length;

          const { links, audit } = linkEpisodesForSecurityWithAudit({
            securityId,
            episodes,
            events,
            tradingSessionDates,
            linkedAt,
          });

          outsideWindowRejects += audit.outsideWindowRejects;
          wrongSecurityRejects += audit.wrongSecurityRejects;
          timestampRejects += audit.timestampRejects;
          otherRejects += audit.otherRejects;

          for (let i = 0; i < links.length; i += input.config.linkBatchSize) {
            const chunk = links.slice(i, i + input.config.linkBatchSize);
            const applied = await applyEventReactionLinkBatch(input.bridge, chunk);
            linksWritten += applied;
            counters.recordsApplied += applied;
          }

          counters.securitiesProcessed += 1;
          logDerivedEvent({
            event: "episode_event_link_security_done",
            executionId: input.config.executionId,
            security_id: securityId,
            episodes: episodes.length,
            events: events.length,
            links: links.length,
          });

          lastCompletedExclusiveCursor = securityId;
          listCursor = securityId;
          const cursorUpdate = nextExclusiveResumeCursor(lastCompletedExclusiveCursor, null);
          resumeAfterSecurityId = cursorUpdate.resumeAfterSecurityId;
          retrySecurityId = null;
        } catch (error) {
          counters.securitiesFailed += 1;
          const message = sanitizeDerivedError(error);
          if (!failedSecurityIds.includes(securityId)) {
            failedSecurityIds.push(securityId);
          }
          if (failureSamples.length < 25) {
            failureSamples.push({ securityId, error: message });
          }
          logDerivedEvent({
            event: "episode_event_link_security_failed",
            executionId: input.config.executionId,
            security_id: securityId,
            error: message,
          });
          const cursorUpdate = nextExclusiveResumeCursor(
            lastCompletedExclusiveCursor,
            securityId,
          );
          resumeAfterSecurityId = cursorUpdate.resumeAfterSecurityId;
          retrySecurityId = cursorUpdate.retrySecurityId;
          stopReason = "failed_security";
          done = false;
          stoppedOnFailure = true;
          break;
        }
      }

      counters.batchesCompleted += 1;
      if (stoppedOnFailure) break;
      if (stopReason === "max_securities") break;
      if (page.length < input.config.candidatePageSize) {
        done = true;
        stopReason = "exhausted";
        resumeAfterSecurityId = null;
        retrySecurityId = null;
        break;
      }
    }

    if (
      candidatePages >= input.config.maxCandidatePages
      && !done
      && stopReason !== "failed_security"
      && stopReason !== "max_securities"
    ) {
      stopReason = "max_batches";
      done = false;
    }
  } catch (error) {
    fatalError = error;
    stopReason = "fatal";
    done = false;
  }

  const result = finish();
  if (fatalError) {
    throw fatalError;
  }
  return result;
}