import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { useHomepageCopy } from "./HomepageTabs";

// Phase A is deliberately fail-closed. No environment flag or client account bypasses approval.
export const HOMEPAGE_AI_ENABLED: boolean = false;
export function AiAnswerPanel({ question, answer, error, onClose }: { question: string; answer: string; error: string; onClose: () => void }) {
  const { copy } = useHomepageCopy();
  return <section className="hp-answer" aria-label={copy.aiAnswer} aria-live="polite" tabIndex={-1}>
    <div className="hp-head"><strong>{question}</strong><button className="hp-control" type="button" onClick={onClose}>{copy.close}</button></div>
    {answer && <ReactMarkdown>{answer}</ReactMarkdown>}
    {error && <p>{error === "DAILY_LIMIT_REACHED" ? copy.upgrade : error === "GATED" ? copy.aiDisabled : copy.aiError}</p>}
    {error === "DAILY_LIMIT_REACHED" && <Link to="/pro">Stocksist Pro</Link>}
    {HOMEPAGE_AI_ENABLED && <Link className="hp-control" to={`/dashboard/ai?prompt=${encodeURIComponent(question)}`}>{copy.continueAi}</Link>}
  </section>;
}
