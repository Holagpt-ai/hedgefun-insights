import { assembleNewsletterEdition, type NewsletterContentInput, type NewsletterContentSection } from "@/lib/newsletter/content-assembly";

export type NewsletterEditionKind = "market-bullets-am" | "market-bullets-pm";

export type EditionSourceBriefRow = {
  brief_type: string;
  content: string;
  generated_at: string;
} | null;

export type EditionSourceMoverRow = {
  symbol: string;
  change_percent: number | null;
};

export type EditionSourceCalendarRow = {
  title: string;
  event_time_et?: string;
};

export type LoadedEditionSources = {
  tradingSessionIso: string;
  editionKind: NewsletterEditionKind;
  marketSessionLabel: string;
  amBrief: EditionSourceBriefRow;
  pmBrief: EditionSourceBriefRow;
  movers: EditionSourceMoverRow[];
  calendar: EditionSourceCalendarRow[];
  moversFreshness?: { stale: boolean; reason: string | null };
  calendarFreshness?: { count: number };
};

const MIN_VERIFIED_SECTIONS = 1;

function briefSection(
  label: string,
  row: EditionSourceBriefRow,
): NewsletterContentSection | null {
  if (!row?.content?.trim()) return null;
  const excerpt = row.content.trim().slice(0, 1200);
  return { kind: "headline", text: `${label}: ${excerpt}`, source: `daily_briefs:${row.brief_type}` };
}

export function resolveNewsletterEditionKind(nowMs = Date.now()): NewsletterEditionKind {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    hour12: false,
    weekday: "short",
  }).formatToParts(new Date(nowMs));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  return hour >= 15 ? "market-bullets-pm" : "market-bullets-am";
}

export function marketSessionLabelForKind(kind: NewsletterEditionKind): string {
  return kind === "market-bullets-pm" ? "U.S. after-hours recap" : "U.S. pre-market";
}

export function buildNewsletterContentFromSources(sources: LoadedEditionSources): NewsletterContentInput | null {
  const sections: NewsletterContentSection[] = [];
  const am = briefSection("AM Intelligence Brief", sources.amBrief);
  const pm = briefSection("PM market recap", sources.pmBrief);
  if (am) sections.push(am);
  if (pm && sources.editionKind === "market-bullets-pm") sections.push(pm);

  if (sources.movers.length > 0 && !sources.moversFreshness?.stale) {
    sections.push({
      kind: "movers",
      title: "Notable movers (delayed)",
      items: sources.movers.slice(0, 8).map((m) => ({
        symbol: m.symbol,
        change_pct: m.change_percent,
      })),
    });
  } else if (sources.moversFreshness?.stale) {
    sections.push({
      kind: "unavailable",
      title: "Market movers",
      reason: sources.moversFreshness.reason ?? "movers_stale",
    });
  }

  if (sources.calendar.length > 0) {
    sections.push({
      kind: "calendar",
      title: "Economic calendar (provider-reported schedule)",
      items: sources.calendar.slice(0, 6).map((c) => ({
        label: c.title,
        time_et: c.event_time_et,
      })),
    });
  }

  const verifiedSections = sections.filter((s) => s.kind !== "unavailable");
  if (verifiedSections.length < MIN_VERIFIED_SECTIONS) {
    return null;
  }

  return {
    tradingSessionIso: sources.tradingSessionIso,
    generatedAtIso: new Date().toISOString(),
    marketSessionLabel: sources.marketSessionLabel,
    sections,
  };
}

export function assembleVerifiedNewsletterEdition(sources: LoadedEditionSources) {
  const input = buildNewsletterContentFromSources(sources);
  if (!input) return { ok: false as const, reason: "insufficient_verified_content" };
  return { ok: true as const, edition: assembleNewsletterEdition(input) };
}