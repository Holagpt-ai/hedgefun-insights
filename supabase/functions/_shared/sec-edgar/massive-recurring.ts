import {
  assessSecIssuerFiling, collectSecIssuerEvidence, emptySecSummary,
  parseCompanyTickersExchangeUniverse, secFilingCoverage, SEC_INCLUDED_FORMS,
  toCatalystRowsFromSec,
} from "./ingest.ts";
import { fetchMassiveFilingDay, isMassiveFilingDate } from "./massive-filings.ts";

export type MassiveCheckpoint = {
  generation: number;
  through_date: string;
  replay_date: string;
  issuer_universe: unknown;
  allowed_empty_dates: string[];
};

export type MassiveDay = {
  date: string;
  eligible_pairs: string[];
  public_rows: ReturnType<typeof toCatalystRowsFromSec>;
  issuer_rows: ReturnType<typeof collectSecIssuerEvidence>;
};

export type MassiveWrite = {
  generation: number;
  through_date: string;
  replay_date: string;
  days: MassiveDay[];
};

const dayMs = 86_400_000;

function addDays(day: string, change: number): string {
  return new Date(Date.parse(day + "T00:00:00Z") + change * dayMs).toISOString().slice(0, 10);
}

function isWeekend(day: string): boolean {
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  return weekday === 0 || weekday === 6;
}

function latestFinalizedDate(now: Date): string {
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => local.find((value) => value.type === name)?.value;
  return addDays(`${part("year")}-${part("month")}-${part("day")}`, -1);
}

/** Advance at most one finalized date and rotate one replay through the prior seven calendar dates. */
export function planMassiveDates(through: string, cursor: string, now: Date) {
  const floor = addDays(through, -6);
  const replay = cursor < floor || cursor > through ? floor : cursor;
  const next = addDays(through, 1);
  const advance = next <= latestFinalizedDate(now) ? next : null;
  return {
    dates: advance ? [replay, advance] : [replay],
    through: advance ?? through,
    cursor: replay === through ? floor : addDays(replay, 1),
  };
}

export async function writeMassiveRecurring(
  deps: {
    apiKey: string | undefined;
    fetchFn: typeof fetch;
    now: Date;
    load: () => Promise<MassiveCheckpoint | null>;
    commit: (write: MassiveWrite) => Promise<unknown | null>;
  },
) {
  const checkpoint = await deps.load();
  if (!checkpoint || !Number.isSafeInteger(checkpoint.generation) ||
      !isMassiveFilingDate(checkpoint.through_date) || !isMassiveFilingDate(checkpoint.replay_date) ||
      !Array.isArray(checkpoint.allowed_empty_dates)) {
    return { ok: false as const, error: "MASSIVE_CHECKPOINT_UNAVAILABLE" };
  }
  const universe = parseCompanyTickersExchangeUniverse(checkpoint.issuer_universe);
  if (!universe.ok) return { ok: false as const, error: "ISSUER_UNIVERSE_INVALID" };
  const plan = planMassiveDates(checkpoint.through_date, checkpoint.replay_date, deps.now);
  const days: MassiveDay[] = [];
  for (const date of plan.dates) {
    const result = await fetchMassiveFilingDay(date, deps.apiKey, deps.fetchFn);
    if (!result.ok) return { ...result, date };
    if (!result.entries.length && !isWeekend(date) && !checkpoint.allowed_empty_dates.includes(date)) {
      return { ok: false as const, error: "MASSIVE_EMPTY_BUSINESS_DAY", date };
    }
    if (result.entries.some((entry) =>
      secFilingCoverage(assessSecIssuerFiling(entry, universe)) === "unresolved")) {
      return { ok: false as const, error: "ISSUER_UNRESOLVED", date };
    }
    days.push({
      date,
      eligible_pairs: result.entries.filter((entry) => SEC_INCLUDED_FORMS.has(entry.form_type))
        .map((entry) => `${entry.accession_number}|${entry.cik}`).sort(),
      public_rows: toCatalystRowsFromSec(result.entries, universe.map, emptySecSummary()),
      issuer_rows: collectSecIssuerEvidence(result.entries, universe),
    });
  }
  const committed = await deps.commit({
    generation: checkpoint.generation,
    through_date: plan.through,
    replay_date: plan.cursor,
    days,
  });
  if (!committed) return { ok: false as const, error: "MASSIVE_COMMIT_REJECTED" };
  return { ok: true as const, mode: "write", provider: "massive", committed };
}
