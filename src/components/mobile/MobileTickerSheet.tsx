import { createContext, useContext, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useAddToWatchlist } from "@/hooks/useAddToWatchlist";
import { useRecentCatalystEnrichment } from "@/hooks/useRecentCatalystEnrichment";
import { formatDelayDisclosure, loadCanonicalChartSeries } from "@/lib/chart/market-data-feed";
import { resolveMarketClock } from "@/lib/market-calendar";
import { publicStockDetailPath } from "@/lib/public/public-workflow-links";
import { TradeCanvasSparkline } from "@/components/charts/TradeCanvasPlots";
import { AuthModals } from "@/components/auth/AuthModals";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";
import { homepageQuestion } from "@/lib/homepage/homepage-intelligence";
import { MobileSheet } from "./MobileSheet";
import { MobilePriceChange, MobileLoading } from "./primitives";
import { formatCompact, formatPrice } from "./format";

export type MobileTicker = {
  symbol: string;
  name?: string | null;
  price?: number | null;
  changePercent?: number | null;
  volume?: number | null;
  /** Source observation line for the values passed in. */
  observation?: string | null;
};

const SESSION_NAME = {
  closed: { en: "Markets closed", es: "Mercado cerrado" },
  "pre-market": { en: "Pre-market", es: "Preapertura" },
  market: { en: "Market open", es: "Mercado abierto" },
  "after-hours": { en: "After hours", es: "Fuera de horario" },
} as const;
const sessionName = (lang: "en" | "es") => SESSION_NAME[resolveMarketClock(new Date()).sessionId][lang];

const Context = createContext<(ticker: MobileTicker) => void>(() => {});
export const useOpenTicker = () => useContext(Context);

function TickerBody({ ticker, onClose, onSignIn }: { ticker: MobileTicker; onClose: () => void; onSignIn: () => void }) {
  const { symbol } = ticker;
  const { user } = useAuth();
  const { lang } = useHomepageCopy();
  const es = lang === "es";
  const { availability, explain } = useHomepageIntelligence();
  const watchlist = useAddToWatchlist();
  const quote = useQuery({
    queryKey: ["m-ticker-quote", symbol],
    queryFn: async () => {
      const { data, error } = await supabase.from("stocks").select("name, price, change_percent, volume, updated_at").eq("symbol", symbol).maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });
  const series = useQuery({
    queryKey: ["m-ticker-1d", symbol],
    queryFn: () => loadCanonicalChartSeries({ symbol, rangeId: "1D" }),
    staleTime: 60_000,
  });
  const catalysts = useRecentCatalystEnrichment([symbol], "market_pulse", Boolean(user));
  const catalyst = catalysts.data?.get(symbol)?.event;
  const closes = (series.data?.ohlcv ?? []).map((bar) => bar.close).filter((value) => Number.isFinite(value) && value > 0);
  // Keep values from the tapped row together; only fill gaps from the stored quote.
  const fromRow = ticker.price != null;
  const price = fromRow ? ticker.price : quote.data?.price;
  const change = fromRow ? ticker.changePercent : quote.data?.change_percent;
  const volume = fromRow ? ticker.volume : quote.data?.volume;
  const name = ticker.name ?? quote.data?.name;
  const stamp = fromRow ? ticker.observation : quote.data?.updated_at ? `${es ? "Actualizado" : "Updated"} ${new Date(quote.data.updated_at).toLocaleString(es ? "es-US" : "en-US")}` : null;

  return (
    <div className="m-stack">
      <div>
        {name && <p className="m-note">{name}</p>}
        <p className="flex items-baseline gap-3">
          <strong className="m-num text-2xl">{formatPrice(price)}</strong>
          <MobilePriceChange value={change} className="text-lg font-bold" />
        </p>
        <p className="m-note">{sessionName(lang)}{stamp ? ` · ${stamp}` : ""}{volume != null ? ` · ${es ? "Volumen" : "Volume"} ${formatCompact(volume)}` : ""}</p>
      </div>
      <div>
        {series.isLoading ? <MobileLoading rows={2} label={es ? "Cargando gráfico" : "Loading chart"} />
          : closes.length > 1 ? (
            <div className="h-32">
              <TradeCanvasSparkline values={closes} positive={closes[closes.length - 1] >= closes[0]} label={`${symbol} 1D`} />
            </div>
          ) : <p className="m-note">{es ? "Gráfico 1D no disponible." : "1D chart unavailable."}</p>}
        {series.data?.freshness && <p className="m-note">1D · {formatDelayDisclosure(series.data.freshness, lang)}</p>}
      </div>
      {catalyst && (
        <div>
          <p className="m-note">{es ? "Catalizador" : "Catalyst"} · {catalyst.source_name} · {catalyst.event_date}</p>
          <p className="text-sm font-semibold">{catalyst.title}</p>
        </div>
      )}
      <div className="m-grid-2">
        <Link className="m-button m-button-primary" to={publicStockDetailPath(symbol)} onClick={onClose}>{es ? "Ver detalles" : "Stock details"}</Link>
        <Link className="m-button" to={`/chart/${encodeURIComponent(symbol)}`} onClick={onClose}>{es ? "Gráfico completo" : "Full chart"}</Link>
        <button type="button" className="m-button" disabled={watchlist.isPending || watchlist.isAdded(symbol)}
          onClick={() => (user ? watchlist.add(symbol) : onSignIn())}>
          {watchlist.isAdded(symbol) ? (es ? "En tu lista" : "In watchlist") : (es ? "Añadir a la lista" : "Add to Watchlist")}
        </button>
        {availability !== "gated" && (
          <button type="button" className="m-button" onClick={() => {
            const context = { kind: "symbol" as const, symbol };
            onClose();
            explain(context, homepageQuestion(context, lang));
          }}>{es ? "Explicar movimiento" : "Explain the move"}</button>
        )}
      </div>
    </div>
  );
}

export function MobileTickerProvider({ children }: { children: ReactNode }) {
  const [ticker, setTicker] = useState<MobileTicker | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const { lang } = useHomepageCopy();
  return (
    <Context.Provider value={setTicker}>
      {children}
      {ticker && (
        <MobileSheet open onOpenChange={(open) => !open && setTicker(null)} title={ticker.symbol} closeLabel={lang === "es" ? "Cerrar" : "Close"}>
          <TickerBody ticker={ticker} onClose={() => setTicker(null)} onSignIn={() => { setTicker(null); setAuthMode("login"); }} />
        </MobileSheet>
      )}
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </Context.Provider>
  );
}
