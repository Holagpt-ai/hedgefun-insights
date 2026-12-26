import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { FilingDetailPanel } from "@/components/filings/FilingDetailPanel";
import { FILING_QUERY, type FilingLang } from "@/lib/filings/filing-copy";
import { publicFilingQuery } from "@/lib/homepage/homepage-filings";
import { HOMEPAGE_CALENDAR_QUERY } from "@/config/homepage-v21";

export function FilingDetailHost({ lang }: { lang: FilingLang }) {
  const [params, setParams] = useSearchParams();
  const filingId = params.get(FILING_QUERY.event);
  const filingDate = params.get(FILING_QUERY.date) ?? params.get(HOMEPAGE_CALENDAR_QUERY.date);
  const { data: filing = null } = useQuery({
    ...publicFilingQuery(filingId ?? "", filingDate),
    enabled: Boolean(filingId),
  });

  const close = () => {
    const next = new URLSearchParams(params);
    next.delete(FILING_QUERY.event);
    next.delete(FILING_QUERY.date);
    setParams(next, { replace: true });
  };

  return (
    <FilingDetailPanel
      key={JSON.stringify([filingId, filingDate, lang])}
      filing={filing}
      lang={lang}
      open={Boolean(filingId && filing)}
      onOpenChange={(open) => { if (!open) close(); }}
    />
  );
}

export function filingDetailSearch(id: string, date: string, current?: URLSearchParams): string {
  const next = new URLSearchParams(current);
  next.set(FILING_QUERY.event, id);
  next.set(FILING_QUERY.date, date);
  return next.toString();
}
