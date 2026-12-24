import { selectDiverseMarketNews, sourceFromEvent } from "./evidence.ts";

function check(value: unknown, message: string) { if (!value) throw new Error(message); }
const sec = {
  verification_state: "provider_reported", provider: "sec_edgar", symbol: "AAPL",
  title: "AAPL filed Form 10-Q", source_name: "SEC EDGAR",
  source_url: "https://www.sec.gov/Archives/edgar/data/123/123456789026000001/report.htm",
  dedupe_key: "sec:1234567890-26-000001:AAPL",
  facts: { source_kind: "sec_filing", attribution_level: "security", cik: "0000000123", accession_number: "1234567890-26-000001" },
};
Deno.test("SEC evidence requires matching official archive, accession and security attribution", () => {
  check(sourceFromEvent(sec)?.name === "SEC EDGAR", "valid SEC source");
  check(sourceFromEvent({
    ...sec,
    source_url: "https://www.sec.gov/Archives/edgar/data/123/1234567890-26-000001.txt",
  })?.url.includes(".txt"), "complete submission txt accepted");
  for (const patch of [
    { source_url: "https://www.sec.gov.evil.example/Archives/edgar/data/123/123456789026000001/report.htm" },
    { dedupe_key: "sec:1234567890-26-000001:MSFT" },
    { facts: { ...sec.facts, attribution_level: "issuer_unattributed" } },
    { facts: { ...sec.facts, cik: "456" } },
    { facts: { ...sec.facts, provider_ticker_conflict: true } },
    { verification_state: "unverified" },
  ]) check(sourceFromEvent({ ...sec, ...patch }) === null, "untrusted SEC source rejected");
});
Deno.test("IR source requires direct attribution and known official issuer host", () => {
  const ir = { ...sec, provider: "company_ir", source_url: "https://www.apple.com/ir/news",
    facts: { attribution_class: "direct", ticker_specific: true } };
  check(sourceFromEvent(ir) !== null, "official IR source accepted");
  check(sourceFromEvent({ ...ir, source_url: "https://investor.apple.com.evil.example/ir/news" }) === null, "spoof rejected");
  check(sourceFromEvent({ ...ir, facts: { attribution_class: "provider_associated", ticker_specific: true } }) === null, "indirect rejected");
});
Deno.test("market overview diversifies publishers and prioritizes stronger sources", () => {
  const rows = [
    { source: "The Motley Fool", url: "https://fool.com/a", headline: "A" },
    { source: "The Motley Fool", url: "https://fool.com/b", headline: "B" },
    { source: "Reuters", url: "https://reuters.com/c", headline: "C" },
    { source: "Market Wire", url: "https://example.com/d", headline: "D" },
  ];
  const selected = selectDiverseMarketNews(rows, 3);
  check(selected.map((row) => row.source).join(",") === "Reuters,Market Wire,The Motley Fool", "diverse trusted order");
});
