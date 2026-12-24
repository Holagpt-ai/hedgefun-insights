import { extractFilingDocument, filingPlainText, filingAcceptedAt } from "./filing-document.ts";

function check(value: unknown, message: string) { if (!value) throw new Error(message); }

Deno.test("ADT 8-K extract stays grounded in Item 8.01", () => {
  const extract = extractFilingDocument(`
    ADT Inc. Current Report
    Item 8.01 Other Events.
    As previously disclosed, on October 29, 2026, ADT Inc. entered into an Agreement and Plan of Merger with Abode Parent, LLC.
    Following the filing of the Definitive Proxy Statement, three complaints have been filed by purported stockholders of the Company.
    The merger consideration of $10.00 per share remains the disclosed cash amount in this supplemental 8-K.
  `);
  check(extract.items.some((item) => item.includes("Item 8.01")), "item extracted");
  check(extract.bullets.join(" ").includes("Agreement and Plan of Merger"), "grounded bullet");
  check(extract.excerpt.startsWith("Item 8.01"), "excerpt starts at the item disclosure");
});

Deno.test("filing text decodes EDGAR numeric punctuation and spacing", () => {
  const text = filingPlainText("<p>&#8220;Company&#x201D;&#160;Company&#8217;s report</p>");
  check(text === "“Company” Company’s report", "numeric entities decoded before extraction");
});

Deno.test("filing takeaways keep a complete case citation and tight quote spacing", () => {
  const result = extractFilingDocument("Item 8.01 Other Events. The Company (the &#8220; Company &#8221;) supplemented its proxy statement. Three complaints were filed against the Company, styled Clark v. ADT Inc., No. 123, and two related actions filed in the same court. The Company provided these supplemental disclosures in response.");
  check(result.bullets.some((item) => item.includes("the “Company”")), "quote whitespace removed");
  check(result.bullets.some((item) => item.includes("Clark v. ADT Inc., No. 123, and two related actions")), "case citation stays intact");
});

Deno.test("uses the acceptance time in the SEC submission header", () => {
  check(filingAcceptedAt("<ACCEPTANCE-DATETIME>20261223123000") === "2026-12-23T17:30:00.000Z", "standard time");
  check(filingAcceptedAt("<ACCEPTANCE-DATETIME>20260701123000") === "2026-07-01T16:30:00.000Z", "daylight time");
  check(filingAcceptedAt("<ACCEPTANCE-DATETIME>20260230123000") === null, "invalid date");
  check(filingAcceptedAt("No official acceptance header") === null, "no assumed time");
});
