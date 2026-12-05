import { estTimezoneAbbr } from "@/lib/price-utils";

/** Trader-oriented ET date/time for AM Inbox cards (session context + freshness). */
export function formatAmInboxTraderTimestamp(
  iso: string | null | undefined,
  now = new Date(),
): string | null {
  if (!iso || !Number.isFinite(Date.parse(iso))) return null;
  const observed = new Date(iso);
  const tz = estTimezoneAbbr(observed);
  const datePart = observed.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = observed.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).replace(/[\u202f\u00a0]/g, " ");
  const sameEtDay =
    observed.toLocaleDateString("en-US", { timeZone: "America/New_York" })
    === now.toLocaleDateString("en-US", { timeZone: "America/New_York" });
  const freshness = sameEtDay ? "today" : "prior session";
  return `${datePart} · ${timePart} ${tz} (${freshness})`;
}