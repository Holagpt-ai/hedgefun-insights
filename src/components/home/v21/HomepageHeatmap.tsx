import { HomepageExplainButton, HomepageMarketExplainButton } from "./HomepageIntelligenceContext";
import { ContextualExplainButton } from "@/components/visual-intelligence/ContextualExplainButton";
import { buildSymbolEnvelope, heatmapExplainQuestion } from "@/lib/visual-intelligence/envelope-builders";
import { TickerQuickViewLink } from "@/components/visual-intelligence/TickerQuickViewLink";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, Treemap } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { useHomepageCopy } from "./HomepageTabs";
import { heatmapPreviewPosition, type HeatmapTileBox } from "./homepage-ai-models";

const pctText = (change: number | null | undefined) => change == null ? "—" : `${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(2)}%`;

export function HomepageHeatmap() {
  const { copy, lang } = useHomepageCopy();
  const map = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const [preview, setPreview] = useState<(HeatmapTileBox & { symbol: string }) | null>(null);
  const openPreview = (tile: HeatmapTileBox & { symbol: string }) => { clearTimeout(closeTimer.current); setPreview(tile); };
  const closePreviewSoon = () => { clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setPreview(null), 150); };
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const host = useRef<HTMLDivElement>(null);
  const [table, setTable] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 600));
    if (host.current) observer.observe(host.current.closest(".homepage-v21") ?? host.current);
    return () => observer.disconnect();
  }, []);
  const query = useQuery({
    queryKey: ["homepage-heatmap-stocks", 80],
    queryFn: async () => {
      const { data, error } = await supabase.from("stocks")
        .select("symbol, name, price, change_percent, market_cap, sector, industry")
        .not("sector", "is", null).not("market_cap", "is", null).gt("market_cap", 0)
        .order("market_cap", { ascending: false }).order("symbol").limit(80);
      if (error) throw error;
      return data ?? [];
    }, staleTime: 60_000,
  });
  const sectors = useMemo(() => {
    const groups = new Map<string, { name: string; size: number; symbol: string; change: number | null }[]>();
    for (const row of query.data ?? []) {
      const sector = row.sector ?? copy.otherSector;
      const rows = groups.get(sector) ?? [];
      rows.push({ name: row.symbol, symbol: row.symbol, size: row.market_cap, change: row.change_percent });
      groups.set(sector, rows);
    }
    return [...groups].map(([name, children]) => ({ name, children }));
  }, [query.data, copy.otherSector]);
  const showTable = narrow || table;
  const previewRow = preview ? query.data?.find((row) => row.symbol === preview.symbol) : undefined;
  const money = (value: number, compact = false) => new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-US", { style: "currency", currency: "USD", ...(compact ? { notation: "compact" as const, maximumFractionDigits: 2 } : {}) }).format(value);
  return <div ref={host}>
    <div className="hp-head hp-map-controls">
      <div className="hp-tabs" role="group" aria-label={copy.heatmapPeriod}>
        <button type="button" aria-pressed="true">1D</button><button type="button" disabled title={copy.notAvailable}>1W</button><button type="button" disabled title={copy.notAvailable}>1M</button>
      </div>
      <div className="hp-actions"><button className="hp-control" type="button" aria-pressed={showTable} disabled={narrow} onClick={() => setTable(!table)}>{copy.tableView}</button>
        <Link className="hp-control" to="/markets/heatmap">{copy.expand}</Link><HomepageMarketExplainButton className="hp-ask-icon" label={copy.explainHeatmap} iconOnly /></div>
    </div>
    {query.isLoading ? <p className="hp-empty" role="status">{copy.loadingData}</p> : query.isError ? <p className="hp-empty">{copy.heatmapError}</p> : !query.data?.length ? <p className="hp-empty">{copy.heatmapEmpty}</p> : showTable ?
      <div className="hp-scroll" tabIndex={0} role="region" aria-label={copy.heatmapData}>
        <table><thead><tr><th scope="col">{copy.sector}</th><th scope="col">{copy.symbol}</th><th scope="col" className="hp-r">{copy.change}</th></tr></thead><tbody>
          {query.data.map((row) => <tr key={row.symbol}><td>{row.sector}</td><th scope="row"><TickerQuickViewLink symbol={row.symbol} href={`/chart/${encodeURIComponent(row.symbol)}`} className="text-[var(--hp-blue)] hover:underline" /></th><td className="hp-r"><span className={row.change_percent === null ? "hp-muted" : row.change_percent >= 0 ? "hp-up" : "hp-down"}>{row.change_percent === null ? "—" : `${row.change_percent >= 0 ? "+" : "−"}${Math.abs(row.change_percent).toFixed(2)}%`}</span></td></tr>)}
        </tbody></table>
      </div> : <div className="hp-map" ref={map}><ResponsiveContainer width="100%" height="100%"><Treemap data={sectors} dataKey="size" isAnimationActive={false} content={(props) => {
        const { x, y, width, height, depth, name, symbol, change } = props as unknown as { x: number; y: number; width: number; height: number; depth: number; name: string; symbol?: string; change?: number | null };
        if (!depth) return <g />;
        if (!symbol) return <g><rect x={x} y={y} width={width} height={height} fill="var(--hp-subtle)" stroke="var(--hp-surface)" /><text x={x + 4} y={y + 13} fontSize={11} fill="var(--hp-ink)">{width > 90 ? name : ""}</text></g>;
        const fill = change === null ? "#e5e7eb" : change >= 0 ? (change > 2 ? "#9aca89" : "#d8edcc") : (change < -2 ? "#e6a2ac" : "#f1cbd2");
        const pct = pctText(change);
        const tile = { symbol, x, y, width, height };
        return <g><Link to={`/chart/${encodeURIComponent(symbol)}`} aria-label={`${symbol} ${pct}`} aria-describedby={preview?.symbol === symbol ? "hp-map-preview" : undefined}
          onMouseEnter={() => openPreview(tile)} onMouseLeave={closePreviewSoon} onFocus={() => openPreview(tile)} onBlur={closePreviewSoon}
          onKeyDown={(event) => { if (event.key === "Escape") setPreview(null); }}><rect x={x + 1} y={y + 18} width={Math.max(0, width - 2)} height={Math.max(0, height - 19)} fill={fill} stroke="var(--hp-surface)" />
          {width > 38 && height > 48 && <text x={x + width / 2} y={y + height / 2 + 5} textAnchor="middle" fill="#0e1a2b" fontSize={width > 80 ? 14 : 11} fontWeight={700}>{symbol}</text>}
          {width > 58 && height > 65 && <text x={x + width / 2} y={y + height / 2 + 20} textAnchor="middle" fill="#0e1a2b" fontSize={11}>{pct}</text>}
        </Link></g>;
      }} /></ResponsiveContainer>
        {preview && previewRow && <div id="hp-map-preview" role="region" aria-label={previewRow.symbol} className="hp-preview" style={heatmapPreviewPosition(preview, map.current?.clientWidth ?? 0, map.current?.clientHeight ?? 0)}
          onMouseEnter={() => clearTimeout(closeTimer.current)} onMouseLeave={closePreviewSoon}
          onFocus={() => clearTimeout(closeTimer.current)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) closePreviewSoon(); }}>
          <div className="hp-head">
            <TickerQuickViewLink symbol={previewRow.symbol} href={`/chart/${encodeURIComponent(previewRow.symbol)}`} className="font-bold text-[var(--hp-ink)] hover:text-[var(--hp-blue)]" />
            <span className={previewRow.change_percent === null ? "hp-muted" : previewRow.change_percent >= 0 ? "hp-up" : "hp-down"}>{pctText(previewRow.change_percent)}</span>
          </div>
          {previewRow.name && <p className="hp-preview-name">{previewRow.name}</p>}
          <dl>
            {previewRow.price != null && <><dt>{copy.previewPrice}</dt><dd>{money(previewRow.price)}</dd></>}
            <dt>{copy.previewMarketCap}</dt><dd>{money(previewRow.market_cap, true)}</dd>
            {previewRow.sector && <><dt>{copy.sector}</dt><dd>{previewRow.sector}</dd></>}
            {previewRow.industry && <><dt>{copy.previewIndustry}</dt><dd>{previewRow.industry}</dd></>}
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <HomepageExplainButton className="hp-control" context={{ kind: "symbol", symbol: previewRow.symbol }} />
            <ContextualExplainButton
              className="hp-control"
              envelope={buildSymbolEnvelope({ symbol: previewRow.symbol, surface: "heatmap", lang })}
              question={heatmapExplainQuestion(previewRow.symbol, lang)}
              lang={lang}
            />
          </div>
          <small>{copy.previewOpenChart} {PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}.</small>
        </div>}
      </div>}
    <div className="hp-legend"><small>−3%</small><i aria-hidden="true" /><small>+3%</small><small>{copy.tileSize}</small></div>
    <p className="hp-data-note">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
  </div>;
}
