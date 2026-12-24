import { extractFilingDocument, filingPlainText, filingAcceptedAt, readFilingResponse } from "./filing-document.ts";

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

Deno.test("ADT court citation stays in one disclosure point", () => {
  const { bullets } = extractFilingDocument("Item 8.01 Other Events. The Company disclosed three complaints, styled Clark v. ADT Inc., et al. , Index No. 656991/2026 (N.Y. Dec. 14, 2026), Connolly v. ADT Inc., et al., Index No. 657028/2026 (N.Y. Dec. 15, 2026) and Ashby v. DeVries, et al., Case No. CACE-26-020208 (Fla. Dec. 16, 2026). The issuer supplemented the definitive proxy statement.");
  check(bullets[0] === "The Company disclosed three complaints, styled Clark v. ADT Inc., et al., Index No. 656991/2026 (N.Y. Dec. 14, 2026), Connolly v. ADT Inc., et al., Index No. 657028/2026 (N.Y. Dec. 15, 2026) and Ashby v. DeVries, et al., Case No. CACE-26-020208 (Fla. Dec. 16, 2026).", "full citation with all three cases");
  check(bullets[1] === "The issuer supplemented the definitive proxy statement.", "separate following sentence");
});

Deno.test("Alico officer disclosure precedes boilerplate and preserves the effective date", () => {
  const { bullets, items } = extractFilingDocument("<p>Item 5.02.</p><p>Departure of Directors or Certain Officers; Election of Directors; Appointment of Certain Officers; Compensatory Arrangements of Certain Officers.</p><p>On December 17, 2026, Bradley Heine, Chief Financial Officer of Alico, Inc. (the “Company”), notified the Company of his intent to resign from his position, effective January 1, 2027.</p><p>Mr. Heine will assist the Company during the transition.</p>");
  check(items[0]?.startsWith("Item 5.02"), "item identified");
  check(bullets[0] === "On December 17, 2026, Bradley Heine, Chief Financial Officer of Alico, Inc. (the “Company”), notified the Company of his intent to resign from his position, effective January 1, 2027.", "first takeaway has resignation and effective date");
  check(bullets[1]?.startsWith("Mr. Heine"), "honorific stays with name");
});

Deno.test("large SEC submissions retain the primary filing and acceptance header without the exhibits", async () => {
  const head = "<SEC-HEADER><ACCEPTANCE-DATETIME>20261223170905</SEC-HEADER>";
  const primary = "<DOCUMENT>\n<TYPE>10-Q\n<TEXT>For the quarterly period ended September 30, 2026."
    + "<!--" + "x".repeat(440_000) + "-->"
    + " Management believes there is substantial doubt about the Company’s ability to continue as a going concern.</TEXT></DOCUMENT>";
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of [head + "<DOC", primary.slice(4, -8), primary.slice(-8) + "<DOCUMENT><TYPE>EX-99.1\nExhibit"]) {
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      controller.close();
    },
  });
  const result = await readFilingResponse(new Response(stream), true);
  check(result === head + primary, "return only SEC header and primary filing");
  check(filingAcceptedAt(result!) === "2026-12-23T22:09:05.000Z", "retain the official acceptance time");
  check(extractFilingDocument(result!).bullets[0] === "Reported results for the quarter ended September 30, 2026 and disclosed substantial doubt about its ability to continue as a going concern.", "extract the substantive quarterly disclosure");
  check(await readFilingResponse(new Response("x".repeat(410_000)), false) === null, "other sources retain the smaller limit");
});

Deno.test("retain an acquisition amendment introduction before the Item 9.01 heading", () => {
  const result = extractFilingDocument("FORM 8-K/A Introductory Note On December 22, 2026, AAR CORP. completed its previously announced acquisition of a controlling interest in MRO Holdings, Inc., a company organized in Panama. The Company is filing this Current Report on Form 8-K/A solely to amend Item 9.01 of the Original Report. The Amendment provides the required financial statements and pro forma financial information related to the Acquisition. Item 9.01. Financial Statements and Exhibits. The Amendment provides the required financial statements and pro forma financial information related to the Acquisition. The statements appear in the attached exhibits.");
  check(result.bullets[0]?.includes("MRO Holdings"), "retain target from the introduction");
  check(result.bullets[1]?.startsWith("The Amendment provides"), "retain the substance of the amendment");
  check(result.bullets.filter((line) => line.startsWith("The Amendment provides")).length === 1, "show the repeated amendment takeaway once");
  check(result.bullets.includes("The statements appear in the attached exhibits."), "retain the distinct disclosure");
});
