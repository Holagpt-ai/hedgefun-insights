import { Link } from "react-router-dom";
import { TrendingNowRail } from "@/components/home/v21/TrendingNowRail";
import { FilingDetailHost } from "@/components/filings/FilingDetailHost";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { HOMEPAGE_V21_HEADLINE } from "@/config/homepage-v21";
import { MobileTickerProvider } from "../MobileTickerSheet";
import { MobileAnswerSheet } from "../MobileAnswerSheet";
import { MobileBrief, MobileIndexStrip, MobileSessionStatus } from "./MobileMarketOverview";
import { MobileWatchlist } from "./MobileWatchlist";
import { MobileMovers } from "./MobileMovers";
import { MobileMarketMap } from "./MobileMarketMap";
import { MobileNews } from "./MobileNews";
import { MobileCalendar } from "./MobileCalendar";
import { MobileFilings } from "./MobileFilings";
import { MobileIpos } from "./MobileIpos";
import { MobileFooter } from "./MobileFooter";
import "@/components/home/v21/homepage-v21.css";
import "../mobile.css";

export default function MobileHome() {
  const { lang } = useHomepageCopy();
  const es = lang === "es";
  const shortcuts = [
    ["/watchlist", es ? "Lista" : "Watchlist"],
    ["/screener", es ? "Buscador" : "Screener"],
    ["/markets/gainers", es ? "Movimientos" : "Movers"],
    ["/earnings", es ? "Ganancias" : "Earnings"],
    ["/trending", es ? "Tendencias" : "Trending"],
    ["/pro", "Stocksist Pro"],
  ];
  return (
    <MobileTickerProvider>
      <div className="homepage-v21 m-scope m-home">
        <h1 className="sr-only">{HOMEPAGE_V21_HEADLINE}</h1>
        <MobileSessionStatus />
        <MobileIndexStrip />
        <MobileBrief />
        <MobileWatchlist />
        <MobileMovers />
        <MobileMarketMap />
        <MobileNews />
        <TrendingNowRail />
        <MobileCalendar />
        <MobileFilings />
        <MobileIpos />
        <nav className="m-chips" aria-label={es ? "Atajos" : "Shortcuts"}>
          {shortcuts.map(([to, label]) => <Link key={to} to={to} className="m-button">{label}</Link>)}
        </nav>
        <MobileFooter />
      </div>
      <MobileAnswerSheet />
      <FilingDetailHost lang={lang} />
    </MobileTickerProvider>
  );
}
