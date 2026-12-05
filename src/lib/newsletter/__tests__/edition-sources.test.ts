import { describe, expect, it } from "vitest";
import {
  assembleVerifiedNewsletterEdition,
  buildNewsletterContentFromSources,
} from "@/lib/newsletter/edition-sources";

describe("edition source assembly", () => {
  it("rejects placeholder-only editions", () => {
    const result = assembleVerifiedNewsletterEdition({
      tradingSessionIso: "2026-12-05",
      editionKind: "market-bullets-am",
      marketSessionLabel: "Pre-market",
      amBrief: null,
      pmBrief: null,
      movers: [],
      calendar: [],
    });
    expect(result.ok).toBe(false);
  });

  it("accepts verified AM brief content", () => {
    const input = buildNewsletterContentFromSources({
      tradingSessionIso: "2026-12-05",
      editionKind: "market-bullets-am",
      marketSessionLabel: "Pre-market",
      amBrief: {
        brief_type: "am",
        content: "Indexes are higher ahead of payrolls. Delayed data only.",
        generated_at: "2026-12-05T11:00:00.000Z",
      },
      pmBrief: null,
      movers: [{ symbol: "AAPL", change_percent: 1.2 }],
      calendar: [],
    });
    expect(input).not.toBeNull();
    const edition = assembleVerifiedNewsletterEdition({
      tradingSessionIso: "2026-12-05",
      editionKind: "market-bullets-am",
      marketSessionLabel: "Pre-market",
      amBrief: {
        brief_type: "am",
        content: "Indexes are higher ahead of payrolls. Delayed data only.",
        generated_at: "2026-12-05T11:00:00.000Z",
      },
      pmBrief: null,
      movers: [{ symbol: "AAPL", change_percent: 1.2 }],
      calendar: [],
    });
    expect(edition.ok).toBe(true);
  });
});