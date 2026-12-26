import { useEffect, useRef, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { TickerQuickViewLink } from "@/components/visual-intelligence/TickerQuickViewLink";
import { fetchHomepageFilings, publicFilingQuery } from "@/lib/homepage/homepage-filings";
import { filingCopy, filingFreshnessCopy } from "@/lib/filings/filing-copy";
import { filingBriefQuery } from "@/lib/filings/filing-brief";
import { filingDisclosurePreview, filingPreview, filingPublication } from "@/lib/filings/filing-preview";
import { filingDetailSearch } from "@/components/filings/FilingDetailHost";
import { publicStockDetailPath } from "@/lib/public/public-workflow-links";
import { useHomepageCopy } from "./HomepageTabs";
import { HomepageExplainButton } from "./HomepageIntelligenceContext";

export function FilingsCard() {
  const queryClient = useQueryClient();
  const { copy, lang } = useHomepageCopy();
  const labels = filingCopy[lang];
  const [params, setParams] = useSearchParams();
  const query = useQuery({ queryKey: ["homepage-public-filings", new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date())], queryFn: fetchHomepageFilings, staleTime: 300_000, refetchInterval: 300_000 });
  const cardRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  const rows = query.data?.rows ?? [];
  const briefs = useQueries({
    queries: rows.map((row) => ({
      ...filingBriefQuery(row.id, lang),
      enabled: visible && row.kind === "filing",
      // The detail panel can retry if an inline preview could not be retrieved.
      retry: false,
    })),
  });
  const freshness = query.data?.coverage
    ? filingFreshnessCopy(query.data.coverage, lang)
    : labels.unverified;
  return <section ref={cardRef} className="hp-card hp-grow" aria-labelledby="hp-filings-title">
    <div className="hp-head"><h2 id="hp-filings-title">{labels.title}</h2><Link to="/calendar">{copy.viewAll}</Link></div>
    <p className="hp-data-note">{labels.window} · {freshness}</p>
    {query.isLoading ? <p role="status">{labels.loading}</p> : query.isError ? <p role="status">{labels.error}</p>
      : !query.data?.rows.length ? <p className="hp-empty">{labels.empty}</p>
      : <ul className="hp-brief">{rows.map((row, index) => {
        const brief = briefs[index]?.data;
        const publication = filingPublication(brief?.acceptedAt ?? row.publishedAt, lang);
        const preview = filingDisclosurePreview(brief?.bullets ?? []) ?? filingPreview(row, lang);
        const previewText = preview ?? (briefs[index]?.isFetching ? labels.loading : labels.excerptUnavailable);
        return <li key={row.id}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><TickerQuickViewLink symbol={row.symbol} href={publicStockDetailPath(row.symbol)} className="text-[var(--hp-blue)] hover:underline" />
          {row.companyName && <span className="min-w-0 text-muted-foreground">{row.companyName}</span>}
          <HomepageExplainButton context={{ kind: "filing", id: row.id }} subject={row.title} className="hp-ask-icon ml-auto" /></div>
        <button type="button" className="text-left text-[var(--hp-blue)] hover:underline" onClick={() => {
          queryClient.setQueryData(publicFilingQuery(row.id, row.date).queryKey, row);
          setParams(new URLSearchParams(filingDetailSearch(row.id, row.date, params)), { replace: false });
        }}>{row.title}</button>
        <small>{row.source} · {row.date}{publication && <> · <time dateTime={publication.iso}>
          {publication.easternDate === row.date ? "" : publication.easternDate + " "}{publication.clock}
        </time> · {publication.age}</>}</small>
        <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{previewText}</p>
      </li>;
      })}</ul>}
    {query.data?.partial && <p className="hp-data-note">{labels.partial}</p>}
  </section>;
}
