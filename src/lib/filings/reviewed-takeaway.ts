import type { HomepageFiling } from "../homepage/homepage-filing-selection";
import { parseSecArchiveUrl } from "./sec-archive";

const AIR_AMENDMENT_TAKEAWAY =
  "The Amendment provides the required financial statements and pro forma financial information related to the Acquisition.";

/** A verified Item 9.01 excerpt for the immutable December 23 AAR submission. */
export function reviewedFilingTakeaway(
  filing: Pick<HomepageFiling, "kind" | "symbol" | "url"> | null,
): string | undefined {
  if (filing?.kind !== "filing" || filing.symbol !== "AIR") return undefined;
  const archive = parseSecArchiveUrl(filing.url);
  return archive?.cik.replace(/^0+(?=\d)/, "") === "1750" && archive.accession === "0001104659-26-140617"
    ? AIR_AMENDMENT_TAKEAWAY
    : undefined;
}
