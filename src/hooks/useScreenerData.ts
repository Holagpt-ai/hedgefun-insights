import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchScreenerFeedState } from "@/lib/screeners/screener-feed-fetch";
import {
  loadVerifiedScreenerGeneration,
  MAX_ROWS_FETCH,
  msUntilStaleTransition,
  unavailableView,
  validateGeneration,
  viewForActiveTab,
  type ScreenerFeedState,
  type ScreenerResultRow,
  type ScreenerTabView,
  type ScreenerUiStatus,
} from "@/lib/screeners/contract";
import { isRadarV2BackedTab } from "@/lib/screeners/radar-v2-adapter";
import type { RadarV2Decision } from "@/lib/screeners/radar-v2-adapter";
import { loadRadarV2Decision } from "@/lib/screeners/radar-v2-source";
import { overlayCanonicalIntradayMetrics } from "@/lib/screeners/screener-radar-intraday-overlay";
import {
  restoreExtendedSessionGappers,
  shouldRestoreGappersFromRadar,
} from "@/lib/screeners/radar-gapper-restoration";
import { getTabEvaluationEvidence } from "@/lib/screeners/tab-evaluation-evidence";
import { isVerifiedRadarV2Decision } from "@/lib/screeners/radar-v2-soft-refresh";
import { resolveRadarBackedScreenerLoad } from "@/lib/screeners/radar-v2-screener-load";
import { resolveRadarHistoricalContextAccessToken } from "@/lib/radar/radar-historical-context-access";
import { mergeHistoricalFieldsOntoLatestRows } from "@/lib/radar/radar-historical-context-cache";
import {
  invalidateRadarHistoricalEnrichment,
  notifyRadarHistoricalPublication,
  requestRadarHistoricalContextPriority,
} from "@/lib/radar/radar-progressive-historical-context";
import { fetchRadarHistoricalContextBatch } from "@/lib/radar/radar-historical-context-client";
import type { RadarV2ScreenerRow } from "@/lib/screeners/radar-v2-adapter";
import { persistHistoricalWorkflowHandoff } from "@/lib/historical-workflow/workflow-handoff-storage";
import { buildRadarRepeatMoversView } from "@/lib/radar/build-radar-repeat-movers-view";
import { recordRadarRepeatMoversView } from "@/lib/radar/radar-repeat-movers-peek";
import { fetchRadarV22BoardDisplayDonors } from "@/lib/screeners/radar-v22-board-enrichment";
import {
  radarV2FetchThrewDecision,
} from "@/lib/screeners/radar-v2-soft-refresh";
import {
  peekRadarV2LoadDiagnostic,
  type RadarV2LoadDiagnostic,
} from "@/lib/screeners/radar-v2-diagnostics";
import type { ScreenerDataSource } from "@/lib/screeners/screener-copy";
import {
  resolveScreenerTruthState,
  type ScreenerTruthState,
} from "@/lib/screeners/screener-truth-state";
import { screenerGenerationSessionAlignment } from "@/lib/screeners/screener-session";
import { resolveActiveTabSessionReference } from "@/lib/screeners/tab-session-reference";
import { shouldApplyRadarHistoricalFailureState } from "@/lib/radar/radar-historical-enrichment-guards";
import type { TabEvaluationEvidenceMap } from "@/lib/screeners/tab-evaluation-evidence";
import type { NhlBaselineStatus } from "@/lib/screeners/contract";
import type { RadarRepeatMoversView } from "@/lib/radar/radar-repeat-movers-types";
import {
  REPEAT_MOVERS_IDLE,
  type RepeatMoversLoadState,
} from "@/lib/radar/repeat-movers-load-state";

export type { ScreenerResultRow, ScreenerUiStatus };

function mergeScreenerPublicationMetadata(
  view: ScreenerTabView,
  feedView: ScreenerTabView | null | undefined,
): ScreenerTabView {
  if (!feedView) return view;
  return {
    ...view,
    nhl_baseline_status: feedView.nhl_baseline_status ?? view.nhl_baseline_status,
    tab_evaluation_evidence:
      feedView.tab_evaluation_evidence ?? view.tab_evaluation_evidence,
  };
}

const ROW_SELECT = [
  "tab_id",
  "symbol",
  "company_name",
  "price",
  "change_percent",
  "volume",
  "avg_volume",
  "rvol",
  "float_shares",
  "gap_percent",
  "high_52w",
  "low_52w",
  "market_cap",
  "prior_session_volume",
  "volume_ratio_prior_session",
  "avg_volume_20d",
  "rvol_20d",
  "rvol_5m",
  "day_high",
  "day_low",
  "range_event",
  "provider_as_of",
  "sync_run_id",
  "updated_at",
].join(",");

function filterCanonicalFieldDonors(
  rows: readonly ScreenerResultRow[] | null | undefined,
): ScreenerResultRow[] {
  if (!rows?.length) return [];
  return rows.filter(
    (row) =>
      row.change_percent !== null ||
      (row.prior_session_volume !== null && row.volume_ratio_prior_session !== null),
  );
}

async function loadRadarEnrichmentContext(
  tabId: string,
  nowMs: number,
): Promise<{ tabView: ScreenerTabView | null; allRows: ScreenerResultRow[] } | null> {
  const fetched = await fetchGenerationOnce();
  if (fetched.resultError || !fetched.resultRows?.length) return null;

  const donorRows = filterCanonicalFieldDonors(fetched.resultRows);
  if (fetched.stateError) {
    return donorRows.length > 0 ? { tabView: null, allRows: donorRows } : null;
  }

  const outcome = validateGeneration(fetched.stateRows, fetched.resultRows, nowMs);
  if (!outcome.ok) {
    return donorRows.length > 0 ? { tabView: null, allRows: donorRows } : null;
  }

  return {
    tabView: viewForActiveTab(outcome.generation, tabId, nowMs, 1),
    allRows: outcome.generation.rows,
  };
}

async function fetchGenerationOnce() {
  const [stateRes, rowsRes] = await Promise.all([
    fetchScreenerFeedState(),
    supabase
      .from("screener_results")
      .select(ROW_SELECT)
      .in("tab_id", [
        "day_trade_radar",
        "gappers",
        "volume_spikes",
        "gainers_losers",
        "unusual_volume",
        "new_highs_lows",
      ])
      .order("tab_id", { ascending: true })
      .order("volume", { ascending: false })
      .order("symbol", { ascending: true })
      .limit(MAX_ROWS_FETCH),
  ]);

  return {
    stateRows: stateRes.stateRows,
    resultRows: (rowsRes.data ?? null) as unknown as ScreenerResultRow[] | null,
    stateError: stateRes.stateError,
    resultError: rowsRes.error,
  };
}

export interface UseScreenerDataOptions {
  /**
   * Optional background refresh interval (ms). Only Day Trade Radar enables this.
   * Other tabs keep the default one-shot load.
   */
  refreshIntervalMs?: number;
  /** When true (default), pause polling while the document is hidden. */
  pauseWhenHidden?: boolean;
}

export function useScreenerData(
  tabId: string,
  options: UseScreenerDataOptions = {},
) {
  const { refreshIntervalMs, pauseWhenHidden = true } = options;
  const [status, setStatus] = useState<ScreenerUiStatus>("loading");
  const [rows, setRows] = useState<ScreenerResultRow[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [providerAsOfMax, setProviderAsOfMax] = useState<string | null>(null);
  const [marketFeed, setMarketFeed] = useState<
    import("@/lib/market-feed/telemetry").MarketFeedTelemetry | null
  >(null);
  // Which source is currently populating the tab, so the UI can show truthful,
  // session-aware copy (Radar V2 vs the verified screener_results path).
  const [source, setSource] = useState<ScreenerDataSource | null>(null);
  const [session, setSession] = useState<string | null>(null);
  const [closedSnapshot, setClosedSnapshot] = useState(false);
  // Snapshot of the existing load diagnostic after each Radar V2 attempt.
  // Used only by the opt-in `?radarDebug=1` surface — not a second decision path.
  const [radarDiagnostic, setRadarDiagnostic] = useState<RadarV2LoadDiagnostic | null>(null);
  const [truthState, setTruthState] = useState<ScreenerTruthState | null>(null);
  const [nhlBaselineStatus, setNhlBaselineStatus] = useState<NhlBaselineStatus | null>(null);
  const [tabEvaluationEvidence, setTabEvaluationEvidence] =
    useState<TabEvaluationEvidenceMap | null>(null);
  const [repeatMoversView, setRepeatMoversView] = useState<RadarRepeatMoversView | null>(null);
  const [repeatMoversLoadState, setRepeatMoversLoadState] =
    useState<RepeatMoversLoadState>(REPEAT_MOVERS_IDLE);
  const softReloadRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!tabId) return;
    let cancelled = false;
    let staleTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let hasLoadedOnce = false;
    let lastVerifiedRadar: RadarV2Decision | null = null;
    let repeatMoversEnrichmentStarted = false;
    let radarPollGeneration = 0;
    const lastViewRef = { current: null as ScreenerTabView | null };
    const lastSourceRef = { current: null as ScreenerDataSource | null };
    const lastValidatedGenerationRef = {
      current: null as {
        syncRunId: string;
        syncedAt: string;
        rows: ScreenerResultRow[];
      } | null,
    };
    const repeatMoversLoadStateRef = { current: REPEAT_MOVERS_IDLE as RepeatMoversLoadState };
    const trackRepeatMoversLoadState = (next: RepeatMoversLoadState) => {
      repeatMoversLoadStateRef.current = next;
      setRepeatMoversLoadState(next);
    };

    const clearStaleTimer = () => {
      if (staleTimer !== null) {
        clearTimeout(staleTimer);
        staleTimer = null;
      }
    };

    const applyView = (
      view: ScreenerTabView,
      soft: boolean,
      resolvedSource: ScreenerDataSource | null = null,
    ) => {
      if (cancelled) return;
      // Never wipe rows on a failed background refresh.
      if (
        soft &&
        view.status === "unavailable" &&
        hasLoadedOnce
      ) {
        return;
      }
      let nextView = view;
      if (
        soft
        && hasLoadedOnce
        && tabId === "day_trade_radar"
        && lastViewRef.current?.rows?.length
        && view.rows.length > 0
      ) {
        const priorRows = lastViewRef.current.rows as RadarV2ScreenerRow[];
        const incomingRows = view.rows as RadarV2ScreenerRow[];
        const priorTradingDate = priorRows[0]?.radar_trading_date ?? null;
        const incomingTradingDate = incomingRows[0]?.radar_trading_date ?? null;
        if (priorTradingDate && priorTradingDate === incomingTradingDate) {
          nextView = {
            ...view,
            rows: mergeHistoricalFieldsOntoLatestRows(incomingRows, priorRows) as ScreenerResultRow[],
            repeatMoversView: view.repeatMoversView ?? lastViewRef.current.repeatMoversView ?? undefined,
          };
        }
      }
      setStatus(nextView.status);
      setNhlBaselineStatus(view.nhl_baseline_status ?? null);
      setTabEvaluationEvidence(view.tab_evaluation_evidence ?? null);
      setRepeatMoversView(nextView.repeatMoversView ?? null);
      if (nextView.repeatMoversView) {
        const readyState: RepeatMoversLoadState = {
          status: "ready",
          view: nextView.repeatMoversView,
        };
        trackRepeatMoversLoadState(readyState);
      } else if (soft && lastViewRef.current?.repeatMoversView) {
        setRepeatMoversView(lastViewRef.current.repeatMoversView);
      }
      lastViewRef.current = nextView;
      lastSourceRef.current = resolvedSource;
      const nowMs = Date.now();
      let rowsForSession = nextView.rows;
      if (
        rowsForSession.length === 0
        && lastValidatedGenerationRef.current
        && nextView.synced_at === lastValidatedGenerationRef.current.syncedAt
      ) {
        rowsForSession = lastValidatedGenerationRef.current.rows;
      }
      const sessionReference = resolveActiveTabSessionReference({
        nowMs,
        activeTabId: tabId,
        rows: rowsForSession,
        providerAsOfMax: nextView.provider_as_of_max,
        tabEvaluationEvidence: (nextView.tab_evaluation_evidence ??
          null) as TabEvaluationEvidenceMap | null,
      });
      const generationSessionAlignment = screenerGenerationSessionAlignment({
        nowMs,
        syncedAt: nextView.synced_at,
        providerAsOfMax: sessionReference ?? nextView.provider_as_of_max,
      });
      setTruthState(
        resolveScreenerTruthState({
          tabId,
          status: nextView.status,
          rowCount: nextView.rows.length,
          syncedAt: nextView.synced_at,
          nhlBaselineStatus: nextView.nhl_baseline_status,
          tabEvaluationEvidence: nextView.tab_evaluation_evidence,
          source: resolvedSource,
          generationSessionAlignment:
            nextView.status === "unavailable" ? generationSessionAlignment : null,
        }),
      );
      if (
        nextView.status === "available" ||
        nextView.status === "stale" ||
        nextView.status === "empty" ||
        nextView.status === "initializing"
      ) {
        setRows(nextView.rows);
        setSyncedAt(nextView.synced_at);
        setProviderAsOfMax(nextView.provider_as_of_max);
        setMarketFeed(nextView.market_feed ?? null);
        hasLoadedOnce = true;
      } else if (!soft) {
        setRows(nextView.rows);
        setSyncedAt(nextView.synced_at);
        setProviderAsOfMax(nextView.provider_as_of_max);
        setMarketFeed(nextView.market_feed ?? null);
      }

      clearStaleTimer();
      if (
        (nextView.status === "available" || nextView.status === "empty") &&
        nextView.synced_at
      ) {
        const delay = msUntilStaleTransition(nextView.synced_at, Date.now());
        if (delay !== null) {
          staleTimer = setTimeout(() => {
            if (cancelled) return;
            const staleView = lastViewRef.current;
            if (!staleView) return;
            setStatus("stale");
            setTruthState(
              resolveScreenerTruthState({
                tabId,
                status: "stale",
                rowCount: staleView.rows.length,
                syncedAt: staleView.synced_at,
                nhlBaselineStatus: staleView.nhl_baseline_status,
                tabEvaluationEvidence: staleView.tab_evaluation_evidence,
                source: lastSourceRef.current,
                generationSessionAlignment: null,
              }),
            );
          }, delay);
        }
      }
    };

    const load = async (soft: boolean) => {
      if (!soft) {
        setStatus("loading");
        setRows([]);
        setSyncedAt(null);
        setProviderAsOfMax(null);
        setMarketFeed(null);
        setSource(null);
        setSession(null);
        setClosedSnapshot(false);
        setRadarDiagnostic(null);
        setTruthState(null);
        setNhlBaselineStatus(null);
        setTabEvaluationEvidence(null);
        setRepeatMoversView(null);
        trackRepeatMoversLoadState(REPEAT_MOVERS_IDLE);
        repeatMoversEnrichmentStarted = false;
        invalidateRadarHistoricalEnrichment();
        hasLoadedOnce = false;
      }

      // Preferred source during an active Radar V2 session (pre-market, market,
      // after-hours): Radar V2 Sentinel. Transient poll failures must not
      // replace a verified Sentinel board with screener_results. Legacy rows
      // overlay confirmation on Day Trade Radar and render as the board only
      // when Radar V2 is genuinely unavailable.
      if (isRadarV2BackedTab(tabId)) {
        let radarDecision: RadarV2Decision;
        try {
          radarDecision = await loadRadarV2Decision(tabId, Date.now());
        } catch {
          radarDecision = radarV2FetchThrewDecision();
        }

        if (!cancelled) {
          setRadarDiagnostic(peekRadarV2LoadDiagnostic());
        }

        const resolved = resolveRadarBackedScreenerLoad({
          tabId,
          soft,
          priorRadar: lastVerifiedRadar,
          radarDecision,
          legacyView: null,
        });

        if (resolved.preserve) return;

        if (resolved.source === "radar-v2" && resolved.view) {
          let view = resolved.view;
          if (isRadarV2BackedTab(tabId)) {
            try {
              const nowMs = Date.now();
              const [enrichmentContext, boardRows] = await Promise.all([
                loadRadarEnrichmentContext(tabId, nowMs),
                fetchRadarV22BoardDisplayDonors(),
              ]);
              const withOverlay = resolveRadarBackedScreenerLoad({
                tabId,
                soft,
                priorRadar: lastVerifiedRadar,
                radarDecision,
                legacyView: enrichmentContext?.tabView ?? null,
                enrichmentRows: enrichmentContext?.allRows ?? null,
                boardRows,
              });
              if (withOverlay.source === "radar-v2" && withOverlay.view) {
                view = mergeScreenerPublicationMetadata(
                  withOverlay.view,
                  enrichmentContext?.tabView,
                );
              }
            } catch {
              // Overlay is optional. A failed legacy read must not drop Sentinel.
            }
          }
          lastVerifiedRadar = resolved.nextPriorRadar;
          if (!cancelled) {
            setSource("radar-v2");
            setSession(resolved.session);
            setClosedSnapshot(view.closedSnapshot === true);
          }
          applyView(view, soft, "radar-v2");

          if (tabId === "day_trade_radar" && view.rows.length > 0) {
            const pollGeneration = ++radarPollGeneration;
            if (!cancelled && !repeatMoversEnrichmentStarted) {
              trackRepeatMoversLoadState({ status: "loading" });
              repeatMoversEnrichmentStarted = true;
            }
            const edgeUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/radar-historical-context`;
            if (!edgeUrl.includes("http")) {
              if (!cancelled) {
                trackRepeatMoversLoadState({ status: "unavailable", reason: "no_session" });
              }
            } else {
              void (async () => {
                const { data: sessionData } = await supabase.auth.getSession();
                if (cancelled || pollGeneration !== radarPollGeneration) return;
                const token = resolveRadarHistoricalContextAccessToken(
                  sessionData.session?.access_token,
                );
                const radarRows = (lastViewRef.current?.rows ?? view.rows) as RadarV2ScreenerRow[];
                if (!radarRows.length) return;
                const publishHistoricalRows = (historicalRows: RadarV2ScreenerRow[], _publicationSeq: number) => {
                  if (cancelled || tabId !== "day_trade_radar" || pollGeneration !== radarPollGeneration) return;
                  const latestRows = (lastViewRef.current?.rows ?? view.rows) as RadarV2ScreenerRow[];
                  if (!latestRows.length) return;
                  const mergedRows = mergeHistoricalFieldsOntoLatestRows(latestRows, historicalRows);
                  for (const row of mergedRows) {
                    if (row.symbol && row.historicalContext) {
                      persistHistoricalWorkflowHandoff(row.historicalContext, {
                        symbol: row.symbol,
                        sourceSurface: "radar",
                        securityId: row.securityId ?? row.historicalContext.securityId,
                      });
                    }
                  }
                  let repeatMoversView = lastViewRef.current?.repeatMoversView ?? null;
                  try {
                    repeatMoversView = buildRadarRepeatMoversView(mergedRows, { nowMs: Date.now() });
                    recordRadarRepeatMoversView(repeatMoversView);
                    trackRepeatMoversLoadState({ status: "ready", view: repeatMoversView });
                  } catch {
                    trackRepeatMoversLoadState({ status: "unavailable", reason: "view_build_failed" });
                  }
                  const nextView: ScreenerTabView = {
                    ...(lastViewRef.current ?? view),
                    rows: mergedRows as ScreenerResultRow[],
                    repeatMoversView: repeatMoversView ?? undefined,
                  };
                  applyView(nextView, true, "radar-v2");
                };

                notifyRadarHistoricalPublication({
                  rows: radarRows,
                  sessionKind: resolved.session,
                  tradingDate: radarRows[0]?.radar_trading_date ?? null,
                  fetchBatch: async (requests) => {
                    try {
                      return await fetchRadarHistoricalContextBatch({
                        url: edgeUrl,
                        accessToken: token,
                        requests,
                      });
                    } catch (error) {
                      if (
                        shouldApplyRadarHistoricalFailureState({
                          cancelled,
                          tabId,
                          expectedTabId: "day_trade_radar",
                          pollGeneration,
                          activePollGeneration: radarPollGeneration,
                          repeatMoversLoadState: repeatMoversLoadStateRef.current,
                        })
                      ) {
                        const reason = error instanceof Error
                          && error.name === "RadarHistoricalContextHttpError"
                          ? "service_http_error"
                          : "enrichment_failed";
                        trackRepeatMoversLoadState({ status: "unavailable", reason });
                      }
                      throw error;
                    }
                  },
                  onHistoricalRows: publishHistoricalRows,
                  isActive: () => !cancelled && tabId === "day_trade_radar" && pollGeneration === radarPollGeneration,
                  isHidden: () => pauseWhenHidden && typeof document !== "undefined" && document.hidden,
                });
              })();
            }
          } else if (tabId === "day_trade_radar") {
            if (!cancelled) {
              trackRepeatMoversLoadState(REPEAT_MOVERS_IDLE);
              invalidateRadarHistoricalEnrichment();
              repeatMoversEnrichmentStarted = false;
            }
          } else {
            invalidateRadarHistoricalEnrichment();
          }
          return;
        }

        lastVerifiedRadar = null;
      }

      const captureValidatedGenerationRows = async () => {
        const fetched = await fetchGenerationOnce();
        if (!fetched.stateError && !fetched.resultError) {
          const validated = validateGeneration(
            fetched.stateRows,
            fetched.resultRows,
            Date.now(),
          );
          if (validated.ok) {
            lastValidatedGenerationRef.current = {
              syncRunId: validated.generation.state.sync_run_id,
              syncedAt: validated.generation.synced_at,
              rows: validated.generation.rows,
            };
          } else {
            lastValidatedGenerationRef.current = null;
          }
        }
        return fetched;
      };

      let view: ScreenerTabView = await loadVerifiedScreenerGeneration(
        captureValidatedGenerationRows,
        { nowMs: Date.now(), activeTabId: tabId },
      );
      const tabGappersEvidence =
        tabId === "gappers"
          ? getTabEvaluationEvidence(
            (view.tab_evaluation_evidence ?? null) as Parameters<
              typeof getTabEvaluationEvidence
            >[0],
            "gappers",
          )
          : null;
      const gappersEvaluationVerified = tabGappersEvidence?.status === "evaluated";
      const overlayTabs = new Set([
        "gappers",
        "new_highs_lows",
        "volume_spikes",
        "gainers_losers",
        "unusual_volume",
      ]);
      if (
        overlayTabs.has(tabId) &&
        view.rows.length > 0 &&
        (tabId !== "gappers" || gappersEvaluationVerified)
      ) {
        try {
          const radarDecision = await loadRadarV2Decision("day_trade_radar", Date.now());
          if (isVerifiedRadarV2Decision(radarDecision)) {
            view = {
              ...view,
              rows: overlayCanonicalIntradayMetrics(view.rows, radarDecision.view.rows),
            };
          }
        } catch {
          // Intraday overlay is optional; screener_results rows remain authoritative.
        }
      }
      let restoredSource: ScreenerDataSource | null = null;
      let restoredSession: string | null = null;
      if (tabId === "gappers" && shouldRestoreGappersFromRadar(view)) {
        try {
          const radarDecision = await loadRadarV2Decision("day_trade_radar", Date.now());
          if (isVerifiedRadarV2Decision(radarDecision) && radarDecision.view) {
            const restored = restoreExtendedSessionGappers({
              session: radarDecision.session,
              radarRows: radarDecision.view.rows,
            });
            if (restored) {
              view = {
                ...view,
                status: restored.status,
                rows: restored.rows,
                synced_at: radarDecision.view.synced_at ?? view.synced_at,
                provider_as_of_max: radarDecision.view.provider_as_of_max ?? view.provider_as_of_max,
                tab_evaluation_evidence: {
                  ...(view.tab_evaluation_evidence ?? {}),
                  gappers: restored.evidence,
                },
              };
              restoredSource = "radar-v2";
              restoredSession = radarDecision.session;
            }
          }
        } catch {
          // A failed Radar read leaves the screener gap-input message in place.
        }
      }
      const skipSoftUnavailable = soft && view.status === "unavailable" && hasLoadedOnce;
      if (!cancelled && !skipSoftUnavailable) {
        setSource(restoredSource ?? "screener-results");
        setSession(restoredSession);
        setClosedSnapshot(false);
      }
      applyView(view, soft, restoredSource ?? "screener-results");
    };

    softReloadRef.current = () => {
      void load(true);
    };
    void load(false);

    if (
      typeof refreshIntervalMs === "number" &&
      refreshIntervalMs > 0
    ) {
      pollTimer = setInterval(() => {
        if (cancelled) return;
        if (pauseWhenHidden && typeof document !== "undefined" && document.hidden) {
          return;
        }
        void load(true);
      }, refreshIntervalMs);
    }

    return () => {
      cancelled = true;
      invalidateRadarHistoricalEnrichment();
      clearStaleTimer();
      if (pollTimer !== null) clearInterval(pollTimer);
    };
  }, [tabId, refreshIntervalMs, pauseWhenHidden]);

  const refetch = useCallback(() => {
    softReloadRef.current();
  }, []);

  const prioritizeHistoricalContext = useCallback((symbol: string) => {
    requestRadarHistoricalContextPriority(symbol);
  }, []);

  return {
    status,
    rows,
    syncedAt,
    providerAsOfMax,
    marketFeed,
    source,
    session,
    closedSnapshot,
    radarDiagnostic,
    truthState,
    nhlBaselineStatus,
    tabEvaluationEvidence,
    repeatMoversView,
    repeatMoversLoadState,
    prioritizeHistoricalContext,
    refetch,
  };
}
