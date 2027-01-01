import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useHomepageFilingList } from "@/components/home/v21/FilingsCard";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { filingCopy, filingFormLabel } from "@/lib/filings/filing-copy";
import { filingDisclosurePreview, filingPreview } from "@/lib/filings/filing-preview";
import { publicFilingQuery } from "@/lib/homepage/homepage-filings";
import { filingDetailSearch } from "@/components/filings/FilingDetailHost";
import { MobileEmpty, MobileLoading, MobileSection, MobileSectionLink } from "../primitives";

/** Dates are calendar days (filing date), never converted to a relative time. */
function shortDate(iso: string, locale: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
}

export function MobileFilings() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const labels = filingCopy[lang];
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { query, rows, briefs, freshness, cardRef } = useHomepageFilingList(lang, 4);

  return (
    <MobileSection id="m-filings" title={labels.title} action={<MobileSectionLink to="/calendar">{copy.viewAll}</MobileSectionLink>}>
      <div ref={cardRef as React.RefObject<HTMLDivElement>}>
        {query.isLoading ? <MobileLoading rows={3} label={labels.loading} />
          : query.isError ? <MobileEmpty onRetry={() => void query.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{labels.error}</MobileEmpty>
          : !rows.length ? <MobileEmpty>{labels.empty}</MobileEmpty>
          : (
            <ul className="m-rows">
              {rows.map((row, index) => {
                const brief = briefs[index]?.data;
                const preview = filingDisclosurePreview(brief?.bullets ?? []) ?? filingPreview(row, lang)
                  ?? (briefs[index]?.isFetching ? labels.loading : row.title);
                const form = filingFormLabel(row.title);
                return (
                  <li key={row.id}>
                    <button type="button" className="m-row items-start" onClick={() => {
                      queryClient.setQueryData(publicFilingQuery(row.id, row.date).queryKey, row);
                      setParams(new URLSearchParams(filingDetailSearch(row.id, row.date, params)), { replace: false });
                    }}>
                      <span className="m-row-id">
                        <span className="flex items-center justify-between gap-2">
                          <b>{row.symbol}</b>
                          <span className="m-chip">{form ? `Form ${form}` : row.kind === "filing" ? labels.filingKind : labels.announcementKind}</span>
                        </span>
                        {row.companyName && <small>{row.companyName}</small>}
                        <span className="m-clamp-3 mt-1 text-sm">{preview}</span>
                        <small className="mt-1">{row.source} · {row.kind === "filing" ? (es ? "Presentado" : "Filed") : (es ? "Publicado" : "Dated")} {shortDate(row.date, es ? "es-US" : "en-US")}</small>
                      </span>
                      <ChevronRight aria-hidden="true" className="mt-1 h-4 w-4 flex-none" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
      <details className="m-note">
        <summary>{labels.window} · {es ? "Cobertura de datos" : "Data coverage"}</summary>
        <p>{freshness}</p>
      </details>
      {query.data?.partial && <p className="m-note">{labels.partial}</p>}
    </MobileSection>
  );
}
