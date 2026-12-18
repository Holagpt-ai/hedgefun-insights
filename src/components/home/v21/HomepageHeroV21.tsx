import { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, Mic, Lock } from "lucide-react";
import { ACCESS_TIER_LABELS } from "@/config/ai-analyst-presets.config";
import { HOMEPAGE_AI_MODELS, HOMEPAGE_AI_DEFAULT_MODEL, canPickHomepageModel, homepageModelForPlan, type HomepageAiModelId } from "./homepage-ai-models";
import { trackEvent } from "@/lib/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { trackAuthHandoff, trackPublicDiscoveryNav } from "@/lib/analytics/public-events";
import { searchTickers, EXCHANGE_LABELS, TYPE_LABELS, type SearchResult } from "@/lib/search-tickers";
import { publicStockDetailPath, publicWatchlistEntryHref } from "@/lib/public/public-workflow-links";
import { PUBLIC_EXTENDED_HOURS_POSITIONING } from "@/lib/public/public-market-copy";
import { AuthModals } from "@/components/auth/AuthModals";
import { HOMEPAGE_V21_BASICS_HREF } from "@/config/homepage-v21";
import { useHomepageTrending } from "@/hooks/useHomepageTrending";
import { useLanguage } from "@/contexts/LanguageContext";
import { homepageV21Copy, type HomepageV21Lang } from "@/lib/homepage/homepage-v21-copy";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { useLocation } from "react-router-dom";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { type HomepageAnswer, type HomepageContext, type HomepageMessage } from "@/lib/homepage/homepage-intelligence";
import { useHomepageIntelligence } from "./HomepageIntelligenceContext";
import { supabase } from "@/integrations/supabase/client";
import { AiAnswerPanel } from "./AiAnswerPanel";
import { WhatMattersToday } from "./WhatMattersToday";

export function HomepageHeroV21() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const userId = user?.id;
  const { pathname } = useLocation();
  const { language } = useLanguage();
  const lang = getEffectiveLanguage(language, pathname) as HomepageV21Lang;
  const copy = homepageV21Copy(lang);
  const trendingQuery = useHomepageTrending(4);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [searchMsg, setSearchMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const requestGen = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<HomepageAnswer | null>(null);
  const [answerLoading, setAnswerLoading] = useState(false);
  const historyRef = useRef<HomepageMessage[]>([]);
  const contextRef = useRef<HomepageContext | null>(null);
  const consumedRequest = useRef(0);
  const { request } = useHomepageIntelligence();
  const [answerError, setAnswerError] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const [homepageAiEnabled, setHomepageAiEnabled] = useState(false);
  const [pickedModel, setPickedModel] = useState<HomepageAiModelId>(HOMEPAGE_AI_DEFAULT_MODEL);
  // Display and request both use the plan-checked value; the server still decides the real model.
  const model = homepageModelForPlan(pickedModel, user ? profile?.plan : null);
  const modelNames: Record<HomepageAiModelId, [string, string]> = { fast: [copy.modelFast, copy.modelFastHint], standard: [copy.modelStandard, copy.modelStandardHint], deep: [copy.modelDeep, copy.modelDeepHint] };
  useEffect(() => {
    setSpeechSupported("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
    return () => { controller.current?.abort(); if (debounceRef.current) clearTimeout(debounceRef.current); requestGen.current++; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setHomepageAiEnabled(false);
    if (!userId) return () => { cancelled = true; };
    const checkAvailability = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error || !session) return;
        const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + session.access_token },
          body: JSON.stringify({ action: "status", question: "Homepage AI availability", history: [], model: "fast", context: null, language: lang }),
        });
        const body = await response.json();
        if (!cancelled) setHomepageAiEnabled(response.ok && body?.enabled === true);
      } catch { if (!cancelled) setHomepageAiEnabled(false); }
    };
    void checkAvailability();
    return () => { cancelled = true; };
  }, [userId, lang]);
  const closeAnswer = () => {
    controller.current?.abort(); setQuestion(""); setAnswerLoading(false);
    historyRef.current = []; contextRef.current = null; inputRef.current?.focus();
  };
  const ask = useCallback(async (text: string, context: HomepageContext | null = null, followUp = false) => {
    controller.current?.abort();
    const q = text.trim().slice(0, 1500);
    if (!q) return;
    setQuestion(q); setResult(null); setAnswerError(""); setShowResults(false); setAnswerLoading(false);
    if (!followUp) { historyRef.current = []; contextRef.current = context; }
    if (!user) { setAnswerError("SIGNUP_PROMPT"); return; }
    if (!homepageAiEnabled) { setAnswerError("GATED"); return; }
    const abort = new AbortController(); controller.current = abort;
    setAnswerLoading(true);
    const history = followUp ? historyRef.current.slice(-6) : [];
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) { if (!abort.signal.aborted) setAnswerError("SIGNUP_PROMPT"); return; }
      const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
        method: "POST", signal: abort.signal,
        headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ question: q, history, model, context: followUp ? contextRef.current : context, language: lang }),
      });
      const body = await response.json();
      if (abort.signal.aborted) return;
      if (!response.ok) { setAnswerError(typeof body.error === "string" ? body.error : "UNAVAILABLE"); return; }
      if (typeof body.answer !== "string" || !Array.isArray(body.sources) || !Array.isArray(body.followUps) || typeof body.asOf !== "string") {
        setAnswerError("UNAVAILABLE"); return;
      }
      const answer = body as HomepageAnswer;
      setResult(answer); contextRef.current = answer.context ?? context;
      historyRef.current = [...history, { role: "user" as const, content: q }, { role: "assistant" as const, content: answer.answer.slice(0, 2000) }].slice(-6);
    } catch { if (!abort.signal.aborted) setAnswerError("UNAVAILABLE"); }
    finally { if (!abort.signal.aborted) setAnswerLoading(false); }
  }, [user, model, lang, homepageAiEnabled]);
  useEffect(() => {
    if (!request || consumedRequest.current === request.id) return;
    consumedRequest.current = request.id;
    void ask(request.question, request.context);
    const frame = requestAnimationFrame(() => document.getElementById("hp-home-ai-answer")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [request, ask]);
  useEffect(() => {
    const handler = (event: MouseEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setShowResults(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const handleSearch = useCallback((value: string) => {
    setQuery(value); setSearchMsg(""); setHighlightedIndex(-1);
    const gen = ++requestGen.current;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim() || value.startsWith("/") || value.includes("?") || value.trim().split(/\s+/).length > 3) {
      setResults([]); setShowResults(false); setIsSearching(false); return;
    }
    setIsSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await searchTickers(value);
        if (gen !== requestGen.current) return;
        setResults(data); setShowResults(true);
        if (!data.length) setSearchMsg(`${copy.searchNoResults} "${value.trim()}"`);
      } catch { if (gen === requestGen.current) { setResults([]); setShowResults(false); setSearchMsg(copy.searchNoResults); } }
      finally { if (gen === requestGen.current) setIsSearching(false); }
    }, 200);
  }, [copy.searchNoResults]);
  const select = (ticker: string) => {
    trackEvent("stock_search", { ticker, source: "homepage_v21_hero" });
    trackPublicDiscoveryNav({ from: "homepage_hero", to: "stock_detail", symbol: ticker });
    setShowResults(false); setQuery(""); setSearchMsg(""); navigate(publicStockDetailPath(ticker));
  };
  const submitSearch = (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = query.trim(); if (!q) return;
    if (q.startsWith("/")) {
      const [command, ticker] = q.split(/\s+/);
      const routes: Record<string, string> = { "/movers": "/markets/gainers", "/screen": "/screener", "/earnings": "/earnings", "/watchlist": publicWatchlistEntryHref(!!user) };
      if ((command === "/quote" || command === "/chart") && ticker && /^[A-Za-z0-9.-]+$/.test(ticker)) {
        navigate(command === "/quote" ? publicStockDetailPath(ticker.toUpperCase()) : `/chart/${ticker.toUpperCase()}`); return;
      }
      if (routes[command]) { navigate(routes[command]); return; }
      setSearchMsg(`${copy.heroSearchPlaceholder}: ${command} TICKER`); return;
    }
    if (q.split(/\s+/).length > 3 || /[?¿]/.test(q) || /^(why|what|how|compare|explain|summarize|por qué|qué|cómo|compara|explica)\b/i.test(q)) { void ask(q); return; }
    if (highlightedIndex >= 0 && results[highlightedIndex]) { select(results[highlightedIndex].ticker); return; }
    if (results.length) { select(results[0].ticker); return; }
    if (q.includes(" ")) { void ask(q); return; }
    setSearchMsg(`${copy.searchNoResults} "${q}"`);
  };
  const trending = trendingQuery.data?.slice(0, 4) ?? [];
  return (
    <>
      <header className="hp-hero" aria-labelledby="homepage-v21-hero-heading">
        <h1 id="homepage-v21-hero-heading" className="hp-hero-title">{copy.heroTitlePrefix} <em>{copy.heroTitleEmphasis}</em></h1>
        <p className="hp-sub">{copy.heroSub}</p>
      </header>
      <div className="hp-cols">
        <div className="hp-stack">
          <div ref={ref} className="relative hp-composer-wrap">
            <form className="hp-composer" role="search" onSubmit={submitSearch}>
              <div className="hp-composer-input">
                <Sparkles aria-hidden="true" />
                <input ref={inputRef} type="search" value={query} onChange={(e) => handleSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setShowResults(false);
                    if (!showResults || !results.length) return;
                    if (e.key === "ArrowDown") { e.preventDefault(); setHighlightedIndex((i) => (i + 1) % results.length); }
                    else if (e.key === "ArrowUp") { e.preventDefault(); setHighlightedIndex((i) => (i + results.length - 1) % results.length); }
                    else if (e.key === "Enter") { e.preventDefault(); submitSearch(); }
                  }}
                  placeholder={copy.heroSearchPlaceholder} aria-label={copy.heroSearchPlaceholder} autoComplete="off"
                  role="combobox" aria-autocomplete="list" aria-expanded={showResults && results.length > 0} aria-controls="hp-search-results"
                  aria-activedescendant={showResults && highlightedIndex >= 0 ? `hp-search-${highlightedIndex}` : undefined} />
              </div>
              <div className="hp-commands" role="group" aria-label={copy.commands}>
                {["/quote", "/movers", "/screen", "/earnings", "/watchlist", "/chart"].map((command) => <button type="button" key={command} onClick={() => { handleSearch(command + " "); inputRef.current?.focus(); }}>{command}</button>)}
              </div>
              <div className="hp-models" role="group" aria-label={copy.modelLabel}>
                <small>{copy.modelLabel}</small>
                {HOMEPAGE_AI_MODELS.map((item) => {
                  const [name, hint] = modelNames[item.id];
                  if (canPickHomepageModel(item.minPlan, user ? profile?.plan : null)) return <button type="button" key={item.id} aria-pressed={model === item.id} title={hint} onClick={() => setPickedModel(item.id)}>{name}</button>;
                  const tier = ACCESS_TIER_LABELS[item.minPlan] ?? item.minPlan;
                  const requirement = `${copy.modelRequires} ${tier} ${copy.modelPlanSuffix}`.trim();
                  return <Link key={item.id} to="/pro" className="hp-model-locked" title={`${hint}. ${requirement}.`} aria-label={`${name}. ${requirement}.`}><Lock aria-hidden="true" />{name}<b>{tier}</b></Link>;
                })}
              </div>
              <div className="hp-composer-foot">
                <small>{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</small>
                <div className="hp-actions">
                  <details className="hp-hours"><summary>{copy.dataHours}</summary><p>{PUBLIC_EXTENDED_HOURS_POSITIONING}</p></details>
                  {speechSupported && <button className="hp-mic" type="button" aria-label={lang === "es" ? "Dictar búsqueda" : "Dictate search"} onClick={() => {
                    type SpeechInput = { lang: string; onresult: (e: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void; start: () => void };
                    const w = window as unknown as { SpeechRecognition?: new () => SpeechInput; webkitSpeechRecognition?: new () => SpeechInput };
                    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
                    if (Speech) { const recognition = new Speech(); recognition.lang = lang === "es" ? "es-ES" : "en-US"; recognition.onresult = (e) => handleSearch(e.results[0][0].transcript); recognition.start(); }
                  }}><Mic aria-hidden="true" /></button>}
                  {!user && <button className="hp-control" type="button" onClick={() => { trackAuthHandoff({ mode: "signup", returnPath: "/", source: "homepage_v21_hero" }); setAuthMode("signup"); }}>{copy.heroCreateAccount}</button>}
                  <button className="hp-primary" type="submit">{copy.heroSearchButton}</button>
                </div>
              </div>
              {!homepageAiEnabled && <p className="hp-data-note">{copy.aiDisabled} {copy.modelGateNote}</p>}
            </form>
            {showResults && results.length > 0 && <ul id="hp-search-results" role="listbox" aria-label={copy.heroSearchButton} className="hp-search-results">
              {results.map((r, i) => <li role="option" aria-selected={i === highlightedIndex} id={`hp-search-${i}`} key={r.ticker}>
                <button type="button" onClick={() => select(r.ticker)} className={i === highlightedIndex ? "hp-search-active" : ""}>
                  <span><b>{r.ticker}</b> {r.name}</span><small>{EXCHANGE_LABELS[r.exchange] ?? r.exchange} · {TYPE_LABELS[r.type] ?? r.type}</small>
                </button>
              </li>)}
            </ul>}
          </div>
          {question && <AiAnswerPanel question={question} result={result} error={answerError} loading={answerLoading} onClose={closeAnswer} onSignIn={() => setAuthMode("login")} onFollowUp={(q) => void ask(q, contextRef.current, true)} />}
          <div className="hp-try"><small>{copy.tryLabel}</small>
            {trending.map((row) => <button type="button" key={row.symbol} onClick={() => void ask(lang === "es" ? "¿Qué datos explican el movimiento de " + row.symbol + "?" : "Why is " + row.symbol + " moving today?", { kind: "symbol", symbol: row.symbol })}>{lang === "es" ? "¿Por qué " + row.symbol + "?" : "Why is " + row.symbol + " moving?"}</button>)}
            <Link to={HOMEPAGE_V21_BASICS_HREF}>{copy.basicsLink}</Link>
          </div>
          <p className="hp-data-note" aria-live="polite">{isSearching ? copy.searchSearching : searchMsg}</p>
        </div>
        <WhatMattersToday />
      </div>
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </>
  );
}
