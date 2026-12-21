import ReactMarkdown from "react-markdown";
import { homepageIntelligenceCopy, safeHomepageSourceUrl, type HomepageAnswer } from "@/lib/homepage/homepage-intelligence";
import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import type { VisualIntelligenceErrorCode } from "@/lib/visual-intelligence/intelligence-client";

export function VisualIntelligenceAnswerPanel({
  question,
  result,
  error,
  loading,
  lang = "en",
  onClose,
  onFollowUp,
  onSignIn,
}: {
  question: string;
  result: HomepageAnswer | null;
  error: VisualIntelligenceErrorCode | "";
  loading: boolean;
  lang?: VisualIntelligenceLang;
  onClose: () => void;
  onFollowUp: (question: string) => void;
  onSignIn?: () => void;
}) {
  const vi = visualIntelligenceCopy[lang];
  const hp = homepageIntelligenceCopy[lang];
  const message = error === "GATED"
    ? vi.copilotOff
    : error === "SIGNUP_PROMPT"
      ? hp.signup
      : error === "DAILY_LIMIT_REACHED" || error === "RATE_LIMITED"
        ? hp.rate
        : error
          ? (lang === "es" ? "Respuesta no disponible." : "Answer unavailable.")
          : "";

  return (
    <section
      className="rounded border border-border bg-background p-3 text-sm shadow-sm"
      aria-live="polite"
      data-testid="visual-intelligence-answer"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="font-medium text-foreground">{question}</p>
        <button type="button" className="shrink-0 text-xs text-muted-foreground underline" onClick={onClose}>
          {vi.closePreview}
        </button>
      </div>
      <p className="mb-2 text-[11px] text-muted-foreground">{vi.delayed} · {vi.noRealtime}</p>
      {loading ? <p role="status">{hp.thinking}</p> : null}
      {error ? <p role="status">{message}</p> : null}
      {error === "SIGNUP_PROMPT" && onSignIn ? (
        <button type="button" className="mt-2 text-xs underline" onClick={onSignIn}>
          {lang === "es" ? "Iniciar sesión" : "Sign in"}
        </button>
      ) : null}
      {result ? (
        <>
          <ReactMarkdown components={{ a: ({ children }) => <span>{children}</span> }}>
            {result.answer}
          </ReactMarkdown>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {hp.checked}{" "}
            {new Date(result.asOf).toLocaleString(lang === "es" ? "es-US" : "en-US")} · {result.tier}
            {result.quota ? ` · ${result.quota.remaining}/${result.quota.limit} ${hp.remaining}` : ""}
          </p>
          <h3 className="mt-2 text-xs font-semibold">{hp.sources}</h3>
          {result.sources.length ? (
            <ul className="list-inside list-disc text-xs">
              {result.sources.map((source) => {
                const url = safeHomepageSourceUrl(source.url);
                return (
                  <li key={source.id}>
                    [{source.id}]{" "}
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-accent-blue underline">
                        {source.title}
                      </a>
                    ) : (
                      source.title
                    )}
                    {" · "}
                    {source.name}
                    {source.publishedAt ? ` · ${source.publishedAt}` : ""}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[11px] text-muted-foreground">{hp.noSources}</p>
          )}
          {result.followUps.length ? (
            <div className="mt-2 flex flex-wrap gap-1" aria-label={hp.followUps}>
              <span className="w-full text-[11px] text-muted-foreground">{hp.followUps}</span>
              {result.followUps.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="rounded border border-border px-2 py-1 text-[11px] hover:border-accent-blue"
                  onClick={() => onFollowUp(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}