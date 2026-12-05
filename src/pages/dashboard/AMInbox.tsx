import { useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { hasProAccess } from "@/lib/entitlement";
import { AIBriefCard } from "@/components/dashboard/AIBriefCard";
import { usePreMarketWorkspace } from "@/hooks/usePreMarketWorkspace";
import { usePageSeo } from "@/hooks/usePageSeo";
import { AM_INBOX_CONFIG } from "@/config/inbox.config";
import {
  SectionShell,
  SectionHeading,
  SectionEmpty,
  SectionLoading,
  SectionUnavailable,
} from "@/components/pre-market/SectionShell";
import { SessionBanner } from "@/components/pre-market/SessionBanner";
import { IndexCards } from "@/components/pre-market/IndexCards";
import { CatalystWatchList } from "@/components/pre-market/CatalystWatchList";
import { EarningsList } from "@/components/pre-market/EarningsList";
import { WatchlistActivityList, WatchlistSessionCompact } from "@/components/pre-market/WatchlistActivityList";
import { VolumeLeaderList } from "@/components/pre-market/VolumeLeaderList";
import { RiskAttentionList } from "@/components/pre-market/RiskAttentionList";
import { OpeningBellChecklist } from "@/components/pre-market/OpeningBellChecklist";
import { HeadlinesList } from "@/components/pre-market/HeadlinesList";
import { buildBeforeOpenEarningsEmptyMessage, etTimestampLabel, relativeAge } from "@/lib/pre-market/builders";
import {
  compactWatchlistNotice,
  isActivePremarketSession,
  watchlistTrackedCount,
} from "@/lib/session-intelligence/watchlist-session";
import { useRadarV2VolumeLeaders } from "@/hooks/useRadarV2VolumeLeaders";
import { resolveVolumeLeadersView } from "@/lib/screeners/radar-v2-volume-leaders";
import { peekRadarV2LoadDiagnostic } from "@/lib/screeners/radar-v2-diagnostics";
import { LateSessionHandoffsList } from "@/components/pre-market/LateSessionHandoffsList";
import { MorningOpportunityBoard } from "@/components/pre-market/MorningOpportunityBoard";
import { collectMorningBoardEnrichmentSymbols } from "@/lib/am-inbox/am-inbox-catalyst-intelligence";
import { buildMorningOpportunityBoard } from "@/lib/am-inbox/morning-opportunity-board";
import { useCatalystPlatformContextForSymbols } from "@/hooks/useCatalystPlatformContextForSymbols";
import { useAmInboxLateSessionHandoffs } from "@/hooks/useAmInboxLateSessionHandoffs";
import { useAmInboxPennyContinuationHandoffs } from "@/hooks/useAmInboxPennyContinuationHandoffs";
import { enrichAmInboxLateSessionViewWithPennyHandoffs } from "@/lib/am-inbox/enrich-late-session-penny-badges";
import { resolveAmInboxSessionDate } from "@/lib/am-inbox/resolve-am-inbox-session-date";
import {
  applyPresentedVolumeLeadersToChecklist,
  buildFreshnessVerifyState,
  buildRadarVerifyState,
  buildSessionMismatchPayload,
  emitPmVerify,
  isPmDebugEnabled,
  isRadarSessionMismatch,
} from "@/lib/pre-market/pm-verify";
import { PRE_MARKET_SCREENER_STALE_MS } from "@/lib/market-data/trust-states";
import { amCatalystWatchNotice } from "@/lib/pre-market/am-catalyst-section-notice";

export default function AMInbox() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pmDebug = isPmDebugEnabled(searchParams);
  const isPro = hasProAccess(profile?.plan);

  usePageSeo({
    title: "Pre-Market Workspace · Stocksist",
    description:
      "Pre-market workspace with provider-reported catalysts, before-open earnings, watchlist activity and market headlines.",
  });

  const ws = usePreMarketWorkspace();
  const data = ws.data;
  const loading = ws.isLoading;
  const etDate = data?.market_context.et_date ?? "";
  const marketStatus = data?.market_context.status;
  const premarketActive = isActivePremarketSession(marketStatus);
  const radarVolumeLeaders = useRadarV2VolumeLeaders(premarketActive);
  const volumeLeadersView = resolveVolumeLeadersView({
    premarketActive,
    workspaceLoading: loading,
    workspaceSection: data?.volume_leaders ?? null,
    radarLoading: radarVolumeLeaders.loading,
    radarDecision: radarVolumeLeaders.decision,
  });

  const catalysts = useMemo(() => data?.catalyst_watch.data ?? [], [data]);
  const catalystWatchNotice = useMemo(
    () => amCatalystWatchNotice(data?.catalyst_watch ?? null),
    [data?.catalyst_watch],
  );

  const trackedCount = useMemo(
    () =>
      watchlistTrackedCount(
        (data?.watchlist_activity.data ?? []).map((r) => r.ticker),
        (data?.watchlist_lifecycle ?? []).map((l) => l.ticker),
      ),
    [data],
  );
  const watchlistNotice = compactWatchlistNotice(marketStatus, trackedCount);

  const amSessionDate = resolveAmInboxSessionDate(data?.market_context.et_date ?? etDate);
  const lateSessionQuery = useAmInboxLateSessionHandoffs(amSessionDate);
  const lateSessionView =
    lateSessionQuery.data?.asOfSessionDate === amSessionDate
      ? lateSessionQuery.data
      : undefined;
  const pennyHandoffsQuery = useAmInboxPennyContinuationHandoffs(
    amSessionDate,
    lateSessionView?.qualifiedCandidates ?? lateSessionView?.candidates ?? [],
  );
  const lateSessionDisplayView = useMemo(() => {
    if (!lateSessionView) return undefined;
    const handoffs = pennyHandoffsQuery.data;
    if (!handoffs?.length) return lateSessionView;
    return enrichAmInboxLateSessionViewWithPennyHandoffs(lateSessionView, handoffs);
  }, [lateSessionView, pennyHandoffsQuery.data]);
  const lateSessionLoading = !!amSessionDate && lateSessionQuery.isPending && !lateSessionView;
  const lateSessionInitialError =
    lateSessionQuery.isError && lateSessionView === undefined;
  const lateSessionRefreshWarning =
    lateSessionQuery.isError && lateSessionView !== undefined;
  const showLateSessionSection = !!user?.id;

  const lateSessionContinuationSection =
    showLateSessionSection ? (
      <section className="flex min-w-0 flex-col gap-2" aria-label="Late-Session Continuation">
        <SectionHeading
          title="Late-Session Continuation"
          subtitle="Prior-session captures · volume-first ordering · not live quotes"
        />
        <LateSessionHandoffsList
          loading={lateSessionLoading}
          error={lateSessionInitialError}
          refreshWarning={lateSessionRefreshWarning}
          onRetry={() => {
            void lateSessionQuery.refetch();
          }}
          expiredCount={lateSessionDisplayView?.expiredCount ?? lateSessionView?.expiredCount ?? 0}
          candidates={lateSessionDisplayView?.candidates ?? lateSessionView?.candidates ?? []}
          qualifiedCandidates={
            lateSessionDisplayView?.qualifiedCandidates ?? lateSessionView?.qualifiedCandidates ?? []
          }
          funnel={lateSessionDisplayView?.funnel ?? lateSessionView?.funnel}
        />
      </section>
    ) : null;

  const morningBoardSymbols = useMemo(() => {
    const radarView = radarVolumeLeaders.decision?.view ?? null;
    return collectMorningBoardEnrichmentSymbols({
      radarSymbols: radarView?.rows?.map((row) => row.symbol),
      continuationSymbols: lateSessionView?.candidates?.map((entry) => entry.context.symbol),
      catalystWatchSymbols: catalysts
        .filter((row) => row.ticker_specific !== false)
        .map((row) => row.symbol),
    });
  }, [catalysts, lateSessionView?.candidates, radarVolumeLeaders.decision]);
  const morningCatalystIntel = useCatalystPlatformContextForSymbols(morningBoardSymbols);
  const morningCatalystPending = morningCatalystIntel.enrichmentPending;

  const morningBoard = useMemo(() => {
    const radarView = radarVolumeLeaders.decision?.view ?? null;
    const generationStale =
      radarView?.status === "stale" ||
      (radarView?.synced_at != null &&
        Date.now() - Date.parse(radarView.synced_at) > PRE_MARKET_SCREENER_STALE_MS);
    return buildMorningOpportunityBoard({
      radarRows: radarView?.rows ?? [],
      radarSession: radarVolumeLeaders.decision?.session ?? null,
      polygonPremarketActive: premarketActive,
      radarStatus: radarView?.status ?? null,
      syncedAt: radarView?.synced_at ?? null,
      providerAsOfMax: radarView?.provider_as_of_max ?? null,
      marketFeed: radarView?.market_feed ?? null,
      continuation: lateSessionView?.candidates ?? [],
      generationStale,
      catalystSymbols: catalysts
        .filter((row) => row.ticker_specific !== false)
        .map((row) => row.symbol),
      platformBySymbol: morningCatalystIntel.platformBySymbol,
      catalystIntelPending: morningCatalystPending,
      catalystIntelError: morningCatalystIntel.isError,
    });
  }, [
    catalysts,
    lateSessionView?.candidates,
    radarVolumeLeaders.decision,
    morningCatalystIntel.platformBySymbol,
    morningCatalystIntel.isError,
    morningCatalystPending,
    premarketActive,
  ]);

  const checklistItems = useMemo(
    () =>
      applyPresentedVolumeLeadersToChecklist({
        premarketActive,
        items: data?.checklist.data ?? [],
        volumeLeadersView,
      }),
    [premarketActive, data?.checklist.data, volumeLeadersView],
  );

  const verifyTick = [
    pmDebug,
    marketStatus,
    data?.server_now,
    ws.isStaleUpdateFailed,
    volumeLeadersView.source,
    volumeLeadersView.section?.data.length ?? 0,
    radarVolumeLeaders.decision?.source,
    radarVolumeLeaders.decision?.reason,
    radarVolumeLeaders.decision?.session,
    radarVolumeLeaders.decision?.view?.synced_at,
    radarVolumeLeaders.observe.preserved,
    radarVolumeLeaders.observe.preserveReason,
    radarVolumeLeaders.observe.lastSuccessfulRefreshAt,
  ].join("|");

  useEffect(() => {
    if (!pmDebug) return;
    const nowMs = Date.now();
    const radarState = buildRadarVerifyState({
      nowMs,
      polygonSession: marketStatus,
      radarDecision: radarVolumeLeaders.decision,
      volumeLeadersView,
      observe: radarVolumeLeaders.observe,
    });
    emitPmVerify(true, "radar-state", radarState);

    const radarSession =
      radarVolumeLeaders.decision?.session ?? peekRadarV2LoadDiagnostic()?.session ?? null;
    if (isRadarSessionMismatch(marketStatus, radarSession)) {
      emitPmVerify(true, "SESSION_MISMATCH", buildSessionMismatchPayload(marketStatus, radarSession));
    }

    emitPmVerify(
      true,
      "freshness",
      buildFreshnessVerifyState({
        nowMs,
        workspace: data,
        workspaceStaleUpdateFailed: ws.isStaleUpdateFailed,
        radarSyncedAt:
          radarVolumeLeaders.decision?.view?.synced_at ??
          peekRadarV2LoadDiagnostic()?.v2SyncedAt ??
          null,
        radarLastReceiveAt: peekRadarV2LoadDiagnostic()?.lastReceiveAt ?? null,
        volumeLeadersSource: volumeLeadersView.source,
      }),
    );

    if (radarVolumeLeaders.observe.preserved) {
      emitPmVerify(true, "preserve", {
        preserve: true,
        previousGenerationId: radarVolumeLeaders.observe.previousGenerationId,
        transientFailureReason: radarVolumeLeaders.observe.preserveReason,
        lastSuccessfulRadarRefreshAt: radarVolumeLeaders.observe.lastSuccessfulRefreshAt,
        preservedBoardAgeSeconds: radarState.preservedBoardAgeSeconds,
      });
    }
    // verifyTick is the intentional change detector for live-proof logs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifyTick]);

  if (!ws.isAuthenticated) {
    return (
      <div className="p-4 md:p-6">
        <div className="rounded-xl border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold">Sign in to open your Pre-Market workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This workspace reads only your authenticated account data.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden p-4 md:p-6">
      {/* 1 — Title + honest data labeling */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Pre-Market</h1>
          <p className="text-sm text-muted-foreground">
            Production workspace · 15-minute delayed market data
          </p>
        </div>
        <button
          onClick={ws.retry}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${ws.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {ws.isStaleUpdateFailed && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
          Update failed — showing the last successful workspace from{" "}
          {etTimestampLabel(ws.dataAsOf)} ({relativeAge(ws.dataAsOf)}).
        </div>
      )}

      {ws.isUnavailable ? (
        <>
          <SectionUnavailable reason="QUERY_FAILED" onRetry={ws.retry} />
          {lateSessionContinuationSection}
        </>
      ) : (
        <>
          {/* Session status */}
          <SessionBanner context={data?.market_context ?? null} loading={loading} />

          {data && (
            <p className="text-[11px] text-muted-foreground">
              Workspace as of {etTimestampLabel(data.server_now)} · {relativeAge(data.server_now)}
            </p>
          )}

          <MorningOpportunityBoard
            model={morningBoard}
            platformBySymbol={morningCatalystIntel.platformBySymbol}
            loading={
              premarketActive &&
              radarVolumeLeaders.loading &&
              (lateSessionView?.candidates.length ?? 0) === 0
            }
          />

          {/* Market Pulse */}
          <SectionShell
            title="Market Pulse"
            subtitle="SPY · QQQ · DIA · IWM — 15-minute delayed"
            section={data?.indexes ?? null}
            loading={loading}
            emptyMessage="No index values met validation."
            onRetry={ws.retry}
          >
            <IndexCards rows={data?.indexes.data ?? []} />
          </SectionShell>

          {/* AI Pre-Market Brief (existing entitlement-enforced flow) */}
          <section className="flex min-w-0 flex-col gap-2">
            <SectionHeading
              title="AI Pre-Market Brief"
              subtitle="Server-generated brief — entitlement enforced by the backend"
            />
            <AIBriefCard
              isPro={isPro}
              config={{ ...AM_INBOX_CONFIG, aiCardTitle: "✦ AI Pre-Market Brief" }}
              briefType="am"
            />
          </section>

          {lateSessionContinuationSection}

          {/* Volume Leaders — Radar V2 during confirmed pre-market; screener_results otherwise. Not Radar V2.2. */}
          <SectionShell
            title="Volume Leaders · sorted by volume"
            subtitle={volumeLeadersView.subtitle}
            section={volumeLeadersView.section}
            loading={volumeLeadersView.loading}
            emptyMessage={volumeLeadersView.emptyMessage}
            staleAfterMs={PRE_MARKET_SCREENER_STALE_MS}
            onRetry={() => {
              ws.retry();
              radarVolumeLeaders.retry();
            }}
            action={
              <button
                onClick={() => navigate("/dashboard/screeners")}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
              >
                Open Screeners <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          >
            <VolumeLeaderList rows={volumeLeadersView.section?.data ?? []} catalysts={catalysts} />
          </SectionShell>

          {/* Catalyst Watch — prioritized stories */}
          <SectionShell
            title="Catalyst Watch"
            subtitle={
              catalystWatchNotice ??
              "Verified ticker-specific catalysts · sector news labeled separately"
            }
            section={data?.catalyst_watch ?? null}
            loading={loading}
            emptyMessage="No provider-reported catalysts in the current window."
            onRetry={ws.retry}
            action={
              <button
                onClick={() => navigate("/dashboard/catalyst")}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
              >
                View Catalyst <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          >
            <CatalystWatchList rows={catalysts} etDate={etDate} />
          </SectionShell>

          {/* Before-Open Earnings — Top 3 */}
          <SectionShell
            title="Before-Open Earnings"
            subtitle="Verified earnings calendar · market-impact ranking · before-open session only"
            section={data?.earnings ?? null}
            loading={loading}
            emptyMessage={buildBeforeOpenEarningsEmptyMessage(data?.earnings_timing_unconfirmed_total ?? 0)}
            onRetry={ws.retry}
            renderWhenEmpty={(data?.earnings_timing_unconfirmed_total ?? 0) > 0}
            action={
              <button
                onClick={() => navigate("/dashboard/catalyst")}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
              >
                Open Catalyst for the full calendar <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          >
            <div className="flex flex-col gap-3">
              {data?.earnings_calendar_source_truncated ? (
                <p
                  className="rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-400"
                  data-testid="am-inbox-earnings-calendar-truncated-warning"
                >
                  The earnings calendar source reached its fetch limit — ranked events and totals shown
                  here may be incomplete. Open Catalyst for the full calendar.
                </p>
              ) : null}
              {(data?.earnings.data.length ?? 0) === 0 && (data?.earnings_timing_unconfirmed_total ?? 0) > 0 && (
                <SectionEmpty
                  message={buildBeforeOpenEarningsEmptyMessage(data!.earnings_timing_unconfirmed_total)}
                  reason={data?.earnings.reason_code}
                />
              )}
              {(data?.earnings.data.length ?? 0) > 0 && (
                <>
                  <EarningsList rows={data?.earnings.data ?? []} />
                  {!!data && data.earnings_confirmed_total > (data.earnings.data.length ?? 0) && (
                    <p className="text-[11px] text-muted-foreground">
                      Showing {data.earnings.data.length} of {data.earnings_confirmed_total} confirmed
                      before-open earnings events ·{" "}
                      <button
                        onClick={() => navigate("/dashboard/catalyst")}
                        className="text-accent-blue hover:underline"
                      >
                        open Catalyst for the full calendar
                      </button>
                    </p>
                  )}
                </>
              )}
              {(data?.earnings_timing_unconfirmed_total ?? 0) > 0 && (
                <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                  <div>
                    <h3 className="text-sm font-medium">Earnings Today — Timing Unconfirmed</h3>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Provider-reported calendar events for today ET without a confirmed BMO/AMC session.
                    </p>
                  </div>
                  {data?.earnings_timing_unconfirmed.status === "unavailable" ? (
                    <SectionUnavailable
                      reason={data.earnings_timing_unconfirmed.reason_code}
                      onRetry={ws.retry}
                    />
                  ) : (
                    <>
                      <EarningsList
                        rows={data?.earnings_timing_unconfirmed.data ?? []}
                        sessionBadge="Timing Unconfirmed"
                      />
                      {!!data && data.earnings_timing_unconfirmed_total > (data.earnings_timing_unconfirmed.data.length ?? 0) && (
                        <p className="text-[11px] text-muted-foreground">
                          Showing {data.earnings_timing_unconfirmed.data.length} of{" "}
                          {data.earnings_timing_unconfirmed_total} timing-unconfirmed earnings events ·{" "}
                          <button
                            onClick={() => navigate("/dashboard/catalyst")}
                            className="text-accent-blue hover:underline"
                          >
                            open Catalyst for the full calendar
                          </button>
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </SectionShell>

          {/* Risk & Attention — Top 3 ticker groups */}
          <SectionShell
            title="Risk & Attention Flags"
            subtitle="Derived only from your watchlist signals, alerts, provider events and open journal trades"
            section={data?.risk_attention ?? null}
            loading={loading}
            emptyMessage="No attention items from currently available data."
            onRetry={ws.retry}
          >
            <RiskAttentionList
              items={data?.risk_attention.data ?? []}
              history={data?.risk_attention_history ?? []}
            />
          </SectionShell>

          {/* Watchlist — session-aware */}
          <SectionShell
            title="Watchlist Pre-Market Activity"
            subtitle="Scoreless · shown only during a confirmed pre-market session · sorted by volume"
            section={data?.watchlist_activity ?? null}
            loading={loading}
            emptyMessage={
              data?.market_context.status === "premarket"
                ? "No current pre-market analysis for your watchlist symbols."
                : data?.market_context.status === "unavailable"
                  ? "The market session cannot be confirmed, so no pre-market analysis is shown."
                  : "No pre-market session is active, so no pre-market analysis is shown."
            }
            onRetry={ws.retry}
            renderWhenEmpty={!premarketActive && !!watchlistNotice && trackedCount > 0}
            action={
              <button
                onClick={() => navigate("/dashboard/watchlist")}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
              >
                Open Watchlist <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          >
            {premarketActive ? (
              <WatchlistActivityList rows={data?.watchlist_activity.data ?? []} />
            ) : watchlistNotice && trackedCount > 0 ? (
              <WatchlistSessionCompact
                notice={watchlistNotice}
                onOpen={() => navigate("/dashboard/watchlist")}
              />
            ) : (
              <WatchlistActivityList rows={data?.watchlist_activity.data ?? []} />
            )}
          </SectionShell>

          {/* Premarket-only lifecycle chips — collapsed outside pre-market */}
          {premarketActive && !loading && data && data.watchlist_lifecycle.length > 0 && (
            <div className="rounded-xl border border-dashed bg-card p-3">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Watchlist symbols without a current pre-market analysis
              </div>
              <div className="flex flex-wrap gap-1.5">
                {data.watchlist_lifecycle.map((l) => (
                  <span
                    key={l.ticker}
                    className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {l.ticker} · {l.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Opening Bell Checklist */}
          <section className="flex flex-col gap-2">
            <SectionHeading
              title="Opening Bell Checklist"
              subtitle="Generated from the data returned above · local session state"
            />
            {loading ? (
              <SectionLoading rows={1} />
            ) : !data || data.checklist.status === "unavailable" ? (
              <SectionUnavailable reason={data?.checklist.reason_code ?? "QUERY_FAILED"} onRetry={ws.retry} />
            ) : (
              <OpeningBellChecklist items={checklistItems} etDate={etDate} />
            )}

            {!loading && data && (
              data.journal_readiness.status === "unavailable" ? (
                <SectionUnavailable
                  reason={data.journal_readiness.reason_code ?? "QUERY_FAILED"}
                  onRetry={ws.retry}
                />

              ) : (
                <div className="rounded-xl border bg-card p-3 text-xs text-muted-foreground">
                  Journal readiness · {data.journal_readiness.data.open_trades} open{" "}
                  {data.journal_readiness.data.open_trades === 1 ? "trade" : "trades"} ·{" "}
                  {data.journal_readiness.data.missing_stop} missing a recorded stop ·{" "}
                  {data.journal_readiness.data.missing_target} missing a recorded target
                </div>
              )
            )}
          </section>

          {/* Market Headlines — Top 3 */}
          <SectionShell
            title="Market Headlines"
            subtitle="Publication time is the provider timestamp — not feed synchronization time"
            section={data?.headlines ?? null}
            loading={loading}
            emptyMessage="No headlines available."
            onRetry={ws.retry}
          >
            <HeadlinesList
              rows={data?.headlines.data ?? []}
              feedSyncAt={data?.headlines_feed_sync ?? null}
            />
          </SectionShell>

          {!loading && !data && <SectionEmpty message="Workspace data is not available yet." />}
        </>
      )}

      {/* Workflow footer */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4">
        <button
          onClick={() => navigate("/dashboard/action-center")}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
        >
          Open Action Center →
        </button>
        <button
          onClick={() => navigate("/dashboard/catalyst")}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
        >
          Open Catalyst →
        </button>
        <button
          onClick={() => navigate("/dashboard/screeners")}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
        >
          Open Screeners →
        </button>
        <button
          onClick={() => navigate("/dashboard/ai")}
          className="text-xs text-accent-blue transition-colors hover:underline"
        >
          Discuss in AI Analyst →
        </button>
      </div>
    </div>
  );
}
