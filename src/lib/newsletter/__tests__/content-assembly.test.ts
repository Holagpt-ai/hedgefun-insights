import { describe, expect, it } from "vitest";
import { assembleNewsletterEdition } from "@/lib/newsletter/content-assembly";

describe("newsletter content assembly", () => {
  it("includes delayed-data disclosure and Stocksist ticker links", () => {
    const edition = assembleNewsletterEdition({
      tradingSessionIso: "2026-12-05",
      generatedAtIso: "2026-12-05T11:00:00.000Z",
      marketSessionLabel: "U.S. pre-market",
      sections: [
        {
          kind: "movers",
          title: "Gainers",
          items: [{ symbol: "aapl", change_pct: 2.5 }],
        },
      ],
    });
    expect(edition.htmlBody.toLowerCase()).toContain("delayed");
    expect(edition.htmlBody).toContain("https://stocksist.com/stocks/AAPL");
    expect(edition.textBody).not.toContain("live scanner");
  });

  it("renders unavailable sections honestly", () => {
    const edition = assembleNewsletterEdition({
      tradingSessionIso: "2026-12-05",
      generatedAtIso: "2026-12-05T11:00:00.000Z",
      marketSessionLabel: "U.S. pre-market",
      sections: [{ kind: "unavailable", title: "Calendar", reason: "Feed stale." }],
    });
    expect(edition.htmlBody).toContain("Feed stale.");
  });
});