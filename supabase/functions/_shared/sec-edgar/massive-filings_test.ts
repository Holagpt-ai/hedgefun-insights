import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fetchMassiveFilingDay } from "./massive-filings.ts";

const day = "2026-12-21";
const filing = {
  filing_date: day,
  accession_number: "0001193125-26-503987",
  cik: "0001799567",
  issuer_name: "DoubleDown Interactive Co., Ltd.",
  filing_url: "https://www.sec.gov/Archives/edgar/data/1799567/000119312526503987/index.htm",
  form_type: "SC TO-T/A",
};

function fetchDay(...results: Array<typeof filing>) {
  return fetchMassiveFilingDay(day, "fixture-key", async () =>
    Response.json({ status: "OK", results }));
}

Deno.test("Massive accepts identical metadata for a combined filing under two excluded forms", async () => {
  const other = { ...filing, form_type: "SC 13E3/A" };
  const forward = await fetchDay(filing, other);
  const reverse = await fetchDay(other, filing);
  assertEquals(forward, reverse);
  if (!forward.ok) throw new Error(forward.error);
  assertEquals(forward.rawRows, 2);
  assertEquals(forward.duplicates, 1);
  assertEquals(forward.entries.map((entry) => entry.form_type), ["SC 13E3/A"]);
});

Deno.test("Massive still rejects form conflicts involving an eligible filing", async () => {
  const eligible = { ...filing, form_type: "8-K" };
  const expected = { ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: 1 };
  assertEquals(await fetchDay(filing, eligible), expected);
  assertEquals(await fetchDay(eligible, filing), expected);
});

Deno.test("Massive still rejects excluded rows with conflicting metadata", async () => {
  const other = { ...filing, form_type: "SC 13E3/A", issuer_name: "Other issuer" };
  assertEquals(await fetchDay(filing, other), {
    ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: 1,
  });
});
