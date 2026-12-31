import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mic, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { searchTickers, EXCHANGE_LABELS, TYPE_LABELS, type SearchResult } from "@/lib/search-tickers";
import { publicInstrumentDetailPath, publicStockDetailPath, publicWatchlistEntryHref } from "@/lib/public/public-workflow-links";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { trackEvent } from "@/lib/analytics";
import { trackPublicDiscoveryNav } from "@/lib/analytics/public-events";
import { useHomepageTrending } from "@/hooks/useHomepageTrending";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { HomepageIntelligenceProvider, useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";
import { AiAnswerPanel } from "@/components/home/v21/AiAnswerPanel";
import { useHomepageAsk } from "@/components/home/v21/useHomepageAsk";
import { HOMEPAGE_AI_DEFAULT_MODEL, HOMEPAGE_AI_MODELS, canPickHomepageModel, homepageModelForPlan, type HomepageAiModelId } from "@/components/home/v21/homepage-ai-models";
import { MobileSheet } from "./MobileSheet";

type SpeechInput = { lang: string; onresult: (e: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void; start: () => void };
type SpeechWindow = { SpeechRecognition?: new () => SpeechInput; webkitSpeechRecognition?: new () => SpeechInput };

const COMMANDS = ["/quote", "/movers", "/screen", "/earnings", "/watchlist", "/chart"];

function SearchBody({ onClose, onSignIn }: { onClose: () => void; onSignIn: () => void }) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const { availability, enabled } = useHomepageIntelligence();
  const trending = useHomepageTrending(4);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState<HomepageAiModelId>(HOMEPAGE_AI_DEFAULT_MODEL);
  const model = homepageModelForPlan(picked, user ? profile?.plan : null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>();
  const generation = useRef(0);
  const { question, result, error, loading, ask, close, followUp } = useHomepageAsk({ model, lang, enabled });
  // Guests keep the existing sign-up prompt; a signed-in account that the server
  // has not enabled sees no AI controls.
  const offersAi = availability !== "gated";
  const speech = typeof window !== "undefined" ? (window as unknown as SpeechWindow) : {};
  const Speech = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;

  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); generation.current++; }, []);

  const search = (value: string) => {
    setQuery(value);
    setMessage("");
    const current = ++generation.current;
    if (debounce.current) clearTimeout(debounce.current);
    const text = value.trim();
    if (!text || value.startsWith("/") || text.includes("?") || text.split(/\s+/).length > 3) { setResults([]); return; }
    debounce.current = setTimeout(async () => {
      const data = await searchTickers(value);
      if (current !== generation.current) return;
      setResults(data);
      if (!data.length) setMessage(`${copy.searchNoResults} "${text}"`);
    }, 200);
  };

  const go = (path: string) => { onClose(); navigate(path); };
  const select = (row: SearchResult) => {
    trackEvent("stock_search", { ticker: row.ticker, source: "mobile_search" });
    trackPublicDiscoveryNav({ from: "homepage_hero", to: "stock_detail", symbol: row.ticker });
    go(publicInstrumentDetailPath(row.ticker, row.type) ?? publicStockDetailPath(row.ticker));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    if (text.startsWith("/")) {
      const [command, ticker] = text.split(/\s+/);
      const routes: Record<string, string> = { "/movers": "/markets/gainers", "/screen": "/screener", "/earnings": "/earnings", "/watchlist": publicWatchlistEntryHref(!!user) };
      if ((command === "/quote" || command === "/chart") && ticker && /^[A-Za-z0-9.-]+$/.test(ticker)) {
        go(command === "/quote" ? publicStockDetailPath(ticker.toUpperCase()) : `/chart/${ticker.toUpperCase()}`);
      } else if (routes[command]) go(routes[command]);
      else setMessage(`${command} TICKER`);
      return;
    }
    const isQuestion = text.split(/\s+/).length > 3 || /[?¿]/.test(text) || /^(why|what|how|compare|explain|summarize|por qué|qué|cómo|compara|explica)\b/i.test(text);
    if (!isQuestion && results.length) { select(results[0]); return; }
    if (offersAi && (isQuestion || text.includes(" "))) { void ask(text); return; }
    setMessage(isQuestion ? (es ? "Las respuestas de IA no están disponibles para esta cuenta." : "AI answers aren't available for this account yet.") : `${copy.searchNoResults} "${text}"`);
  };

  return (
    <div className="m-stack">
      <form role="search" onSubmit={submit} className="flex gap-2">
        <input ref={inputRef} autoFocus type="search" enterKeyHint="search" autoComplete="off" className="m-input"
          value={query} onChange={(e) => search(e.target.value)}
          aria-label={es ? "Buscar ticker o empresa" : "Search ticker or company"}
          placeholder={es ? "Ticker o empresa" : "Ticker or company"} />
        {Speech && (
          <button type="button" className="m-icon-button" aria-label={es ? "Dictar búsqueda" : "Dictate search"} onClick={() => {
            const recognition = new Speech();
            recognition.lang = es ? "es-ES" : "en-US";
            recognition.onresult = (e) => search(e.results[0][0].transcript);
            recognition.start();
          }}><Mic aria-hidden="true" className="h-5 w-5" /></button>
        )}
        <button type="submit" className="m-icon-button" aria-label={copy.heroSearchButton}><Search aria-hidden="true" className="h-5 w-5" /></button>
      </form>
      {message && <p className="m-note" role="status">{message}</p>}
      {results.length > 0 && (
        <ul className="m-rows" aria-label={copy.heroSearchButton}>
          {results.map((row) => (
            <li key={row.ticker}>
              <button type="button" className="m-row" onClick={() => select(row)}>
                <span className="m-row-id"><b>{row.ticker}</b><small>{row.name}</small></span>
                <span className="m-note">{EXCHANGE_LABELS[row.exchange ?? ""] ?? row.exchange} · {TYPE_LABELS[row.type ?? ""] ?? row.type}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {question && <AiAnswerPanel question={question} result={result} error={error} loading={loading} onClose={close} onSignIn={onSignIn} onFollowUp={followUp}
        gatedMessage={es ? "Las respuestas de IA no están disponibles para esta cuenta." : "AI answers aren't available for this account yet."} />}
      <div>
        <p className="m-note">{copy.commands}</p>
        <div className="m-chips">
          {COMMANDS.map((command) => <button key={command} type="button" className="m-button" onClick={() => { search(command + " "); inputRef.current?.focus(); }}>{command}</button>)}
        </div>
      </div>
      {offersAi && !!trending.data?.length && (
        <div>
          <p className="m-note">{copy.tryLabel}</p>
          <div className="m-chips">
            {trending.data.slice(0, 4).map((row) => (
              <button key={row.symbol} type="button" className="m-button" onClick={() => void ask(es ? `¿Qué datos explican el movimiento de ${row.symbol}?` : `Why is ${row.symbol} moving today?`, { kind: "symbol", symbol: row.symbol })}>
                {es ? `¿Por qué ${row.symbol}?` : `Why is ${row.symbol} moving?`}
              </button>
            ))}
          </div>
        </div>
      )}
      {enabled && (
        <div className="hp-tabs" role="group" aria-label={copy.modelLabel}>
          {HOMEPAGE_AI_MODELS.filter((item) => canPickHomepageModel(item.minPlan, profile?.plan)).map((item) => (
            <button key={item.id} type="button" aria-pressed={model === item.id} onClick={() => setPicked(item.id)}>
              {{ fast: copy.modelFast, standard: copy.modelStandard, deep: copy.modelDeep }[item.id]}
            </button>
          ))}
        </div>
      )}
      <nav className="m-grid-2" aria-label={es ? "Atajos" : "Shortcuts"}>
        {[
          ["/screener", es ? "Buscador" : "Stock screener"],
          ["/markets/gainers", es ? "Movimientos" : "Market movers"],
          ["/earnings", es ? "Ganancias" : "Earnings calendar"],
          ["/calendar", es ? "Catalizadores" : "Catalyst calendar"],
        ].map(([to, label]) => <Link key={to} to={to} className="m-button" onClick={onClose}>{label}</Link>)}
      </nav>
      <p className="m-note">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
    </div>
  );
}

export default function MobileSearchSheet({ onClose, onSignIn }: { onClose: () => void; onSignIn: () => void }) {
  const { lang } = useHomepageCopy();
  return (
    <MobileSheet open full onOpenChange={(open) => !open && onClose()} title={lang === "es" ? "Buscar" : "Search"} closeLabel={lang === "es" ? "Cerrar" : "Close"}>
      <HomepageIntelligenceProvider>
        <SearchBody onClose={onClose} onSignIn={onSignIn} />
      </HomepageIntelligenceProvider>
    </MobileSheet>
  );
}
