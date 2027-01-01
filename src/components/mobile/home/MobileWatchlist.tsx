import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useHomepageWatchlistAssets } from "@/hooks/useHomepageWatchlistAssets";
import { trackAuthHandoff } from "@/lib/analytics/public-events";
import { AuthModals } from "@/components/auth/AuthModals";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { MobileEmpty, MobileLoading, MobilePriceChange, MobileSection, MobileSectionLink } from "../primitives";
import { useOpenTicker } from "../MobileTickerSheet";
import { formatPrice } from "../format";

export function MobileWatchlist() {
  const { lang } = useHomepageCopy();
  const es = lang === "es";
  const { user } = useAuth();
  const assets = useHomepageWatchlistAssets();
  const openTicker = useOpenTicker();
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const rows = (assets.data ?? []).slice(0, 5);
  return (
    <MobileSection id="m-watchlist" title={es ? "Mi lista de seguimiento" : "My Watchlist"}
      action={user && rows.length > 0 ? <MobileSectionLink to="/watchlist">{es ? "Ver todo" : "View all"}</MobileSectionLink> : undefined}>
      {!user ? (
        <div className="m-empty">
          <p>{es ? "Inicia sesión para ver tus símbolos guardados." : "Sign in to see your saved symbols with delayed quotes."}</p>
          <button type="button" className="m-button m-button-primary" onClick={() => { trackAuthHandoff({ mode: "login", returnPath: "/", source: "homepage_my_assets" }); setAuthMode("login"); }}>
            {es ? "Iniciar sesión" : "Log in"}
          </button>
        </div>
      ) : assets.isLoading ? <MobileLoading label={es ? "Cargando lista" : "Loading watchlist"} />
        : assets.isError ? <MobileEmpty>{es ? "No se pudo cargar tu lista. Inténtalo más tarde." : "Could not load your watchlist. Try again later."}</MobileEmpty>
        : assets.isEmpty ? (
          <div className="m-empty">
            <p>{es ? "Aún no has guardado símbolos." : "No symbols saved yet."}</p>
            <Link className="m-button" to="/watchlist">{es ? "Abrir lista" : "Open Watchlist"}</Link>
          </div>
        ) : (
          <>
            <ul className="m-rows">
              {rows.map((row) => (
                <li key={row.symbol}>
                  <button type="button" className="m-row" onClick={() => openTicker({ symbol: row.symbol, name: row.name, price: row.price, changePercent: row.changePercent })}>
                    <span className="m-row-id"><b>{row.symbol}</b>{row.name && <small>{row.name}</small>}</span>
                    <span className="m-row-value"><span className="m-num">{formatPrice(row.price)}</span><MobilePriceChange value={row.changePercent} /></span>
                  </button>
                </li>
              ))}
            </ul>
            {assets.quotesUnavailable && <p className="m-note">{es ? "Datos diferidos no disponibles para algunos símbolos." : "Delayed market data temporarily unavailable for some symbols."}</p>}
          </>
        )}
      <p className="m-note">{es ? "Lista de seguimiento · no indica propiedad" : "Watchlist · not proof of ownership"}</p>
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </MobileSection>
  );
}
