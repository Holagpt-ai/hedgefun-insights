import { describe, expect, it } from "vitest";
import { extractFilingDocument, decodeFilingEntities } from "../filing-document";
import { filingDisclosurePreview } from "../filing-preview";
import { filingFreshnessCopy, suggestedFilingQuestions } from "../filing-copy";

const ADT_8K = `
UNITED STATES SECURITIES AND EXCHANGE COMMISSION
CURRENT REPORT
Date of Report (Date of earliest event reported): December 23, 2026
ADT Inc.
Item 8.01 Other Events.
As previously disclosed, on October 29, 2026, ADT Inc. entered into an Agreement and Plan of Merger with Abode Parent, LLC.
Following the filing of the Definitive Proxy Statement, three complaints have been filed by purported stockholders of the Company.
The Board continues to unanimously recommend that the Company's stockholders vote FOR the merger agreement proposal.
This analysis indicated an approximate implied per share equity value reference range for the Company of $9.95 to $15.20, as compared to the closing share price of the common stock as of October 27, 2026, of $6.87, and the merger consideration of $10.00.
`;

describe("filing document extract", () => {
  it("decodes filing punctuation and spacing without interpreting markup", () => {
    expect(decodeFilingEntities("&#8220;Company&#x201d;&#160;Company&#8217;s &amp; Co."))
      .toBe("“Company” Company’s & Co.");
    expect(decodeFilingEntities("&amp;#8220; &lt;script&gt; &#1114112;"))
      .toBe("“ <script> &#1114112;");
  });
  it("grounds ADT 8-K bullets in the Item 8.01 disclosure", () => {
    const extract = extractFilingDocument(ADT_8K);
    expect(extract.items.some((item) => /Item 8\.01/i.test(item))).toBe(true);
    expect(extract.bullets.join(" ")).toMatch(/Agreement and Plan of Merger|three complaints|\$10\.00/);
    expect(extract.bullets.length).toBeGreaterThan(0);
    expect(extract.bullets.length).toBeLessThanOrEqual(5);
  });

  it("keeps complete legal citations and normalizes quote spacing", () => {
    const { bullets } = extractFilingDocument("Item 8.01 Other Events. The Company (the &#8220; Company &#8221;) supplemented its proxy statement. Three complaints were filed against the Company, styled Clark v. ADT Inc., No. 123, and two related actions filed in the same court. The Company provided these supplemental disclosures in response.");
    expect(bullets.join(" ")).toContain("the “Company”");
    expect(bullets.join(" ")).toContain("Clark v. ADT Inc., No. 123, and two related actions filed in the same court.");
  });

  it("returns no bullets for empty documents", () => {
    expect(extractFilingDocument("   ").bullets).toEqual([]);
  });

  it("starts the excerpt at the Item disclosure, not the EDGAR submission header", () => {
    const extract = extractFilingDocument(`
      0001628280-26-081143.txt : 20261223
      ACCESSION NUMBER: 0001628280-26-081143
      CONFORMED SUBMISSION TYPE: 8-K
      COMPANY CONFORMED NAME: ADT Inc.
      ${ADT_8K}
    `);
    expect(extract.excerpt).toMatch(/^Item 8\.01/);
    expect(extract.excerpt).not.toMatch(/ACCESSION NUMBER/);
  });
});

describe("filing copy", () => {
  it("derives freshness from verified ingestion status", () => {
    expect(filingFreshnessCopy({ verified: true, ingestionPaused: true, latestFilingDate: "2026-12-23" }, "en"))
      .toBe("SEC recurring refresh is paused. Public filings through 2026-12-23.");
    expect(filingFreshnessCopy({ verified: false, ingestionPaused: null, latestFilingDate: "2026-12-23" }, "es"))
      .toContain("No se pudo verificar");
  });

  it("tailors suggested questions to the ADT 8-K", () => {
    const questions = suggestedFilingQuestions({
      symbol: "ADT", title: "ADT filed Form 8-K", kind: "filing", items: ["Item 8.01 Other Events"], lang: "en",
    });
    expect(questions[0]).toContain("Form 8-K");
    expect(questions[1]).toContain("Item 8.01");
  });
});

it("keeps court abbreviations inside the full ADT citation", () => {
  const { bullets } = extractFilingDocument("Item 8.01 Other Events. The Company disclosed three complaints, styled Clark v. ADT Inc., et al. , Index No. 656991/2026 (N.Y. Dec. 14, 2026), Connolly v. ADT Inc., et al., Index No. 657028/2026 (N.Y. Dec. 15, 2026) and Ashby v. DeVries, et al., Case No. CACE-26-020208 (Fla. Dec. 16, 2026). The issuer supplemented the definitive proxy statement.");
  expect(bullets[0]).toBe("The Company disclosed three complaints, styled Clark v. ADT Inc., et al., Index No. 656991/2026 (N.Y. Dec. 14, 2026), Connolly v. ADT Inc., et al., Index No. 657028/2026 (N.Y. Dec. 15, 2026) and Ashby v. DeVries, et al., Case No. CACE-26-020208 (Fla. Dec. 16, 2026).");
  expect(bullets[1]).toBe("The issuer supplemented the definitive proxy statement.");
});

it("uses the ALCO officer disclosure and preserves the effective date in its card excerpt", () => {
  const { bullets, items } = extractFilingDocument("<p>Item 5.02.</p><p>Departure of Directors or Certain Officers; Election of Directors; Appointment of Certain Officers; Compensatory Arrangements of Certain Officers.</p><p>On December 17, 2026, Bradley Heine, Chief Financial Officer of Alico, Inc. (the “Company”), notified the Company of his intent to resign from his position, effective January 1, 2027.</p><p>Mr. Heine will assist the Company during the transition.</p>");
  expect(items[0]).toMatch(/^Item 5.02/);
  expect(bullets[0]).toBe("On December 17, 2026, Bradley Heine, Chief Financial Officer of Alico, Inc. (the “Company”), notified the Company of his intent to resign from his position, effective January 1, 2027.");
  expect(bullets[1]).toMatch(/^Mr\. Heine/);
  expect(filingDisclosurePreview(bullets)).toBe("CFO Bradley Heine plans to resign effective January 1, 2027.");
});

const cardCases: [string[], string][] = [
  [["In connection with the Reverse Stock Split, every 100 shares will be automatically converted into one share of common stock."], "Announced a 1-for-100 reverse stock split."],
  [["The Merger Agreement was described in the Definitive Proxy Statement, and three complaints have been filed by purported stockholders."], "Disclosed three shareholder complaints related to the proxy statement for its proposed merger."],
  [["The parties entered into a Termination Agreement to terminate the Debt-to-Equity Rights Purchase Agreement."], "Agreed to terminate its debt-to-equity rights purchase agreement."],
  [["AAR completed its acquisition of a controlling interest in MRO Holdings, Inc., a company organized in Panama.", "The Amendment provides the required financial statements and pro forma financial information related to the Acquisition."], "Amended its 8-K to add financial statements and pro forma figures for the MRO Holdings, Inc. acquisition."],
];
it.each(cardCases)("uses the source-supported action on the filing card", (bullets, expected) => {
  expect(filingDisclosurePreview(bullets)).toBe(expected);
});
