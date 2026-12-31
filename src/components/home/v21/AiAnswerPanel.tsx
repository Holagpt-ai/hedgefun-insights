import ReactMarkdown from "react-markdown";
import { homepageIntelligenceCopy, safeHomepageSourceUrl, type HomepageAnswer } from "@/lib/homepage/homepage-intelligence";
import { useHomepageCopy } from "./HomepageTabs";

export function AiAnswerPanel({ question, result, error, loading, onClose, onFollowUp, onSignIn, gatedMessage }: {
  question: string; result: HomepageAnswer | null; error: string; loading: boolean;
  onClose: () => void; onFollowUp: (question: string) => void; onSignIn: () => void; gatedMessage?: string;
}) {
  const { copy, lang } = useHomepageCopy();
  const labels = homepageIntelligenceCopy[lang];
  const message = error === "GATED" ? gatedMessage ?? copy.aiDisabled : error === "SIGNUP_PROMPT" ? labels.signup
    : error === "DAILY_LIMIT_REACHED" || error === "RATE_LIMITED" ? labels.rate : copy.aiError;
  return <section id="hp-home-ai-answer" className="hp-answer" aria-label={copy.aiAnswer} aria-live="polite" tabIndex={-1}>
    <div className="hp-head"><strong>{question}</strong><button className="hp-control" type="button" onClick={onClose}>{copy.close}</button></div>
    {loading && <p role="status">{labels.thinking}</p>}
    {error && <p role="status">{message}</p>}
    {error === "SIGNUP_PROMPT" && <button type="button" className="hp-control" onClick={onSignIn}>{lang === "es" ? "Iniciar sesión" : "Sign in"}</button>}
    {result && <>
      <ReactMarkdown components={{ a: ({ children }) => <span>{children}</span> }}>{result.answer}</ReactMarkdown>
      <p className="hp-data-note">{labels.checked} {new Date(result.asOf).toLocaleString(lang === "es" ? "es-US" : "en-US")} · {result.tier}
        {result.quota ? ` · ${result.quota.remaining}/${result.quota.limit} ${labels.remaining}` : ""}</p>
      <h3>{labels.sources}</h3>
      {result.sources.length ? <ul>{result.sources.map((source) => {
        const url = safeHomepageSourceUrl(source.url);
        return <li key={source.id}>[{source.id}] {url
          ? <a href={url} target="_blank" rel="noopener noreferrer">{source.title}</a> : source.title}
          {" · "}{source.name}{source.publishedAt ? " · " + source.publishedAt : ""}</li>;
      })}</ul> : <p className="hp-data-note">{labels.noSources}</p>}
      {!!result.followUps.length && <div className="hp-try" aria-label={labels.followUps}>
        <small>{labels.followUps}</small>{result.followUps.map((q) =>
          <button type="button" key={q} onClick={() => onFollowUp(q)}>{q}</button>)}
      </div>}
    </>}
  </section>;
}
