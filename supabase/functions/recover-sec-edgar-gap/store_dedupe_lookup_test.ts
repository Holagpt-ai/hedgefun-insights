import { assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH,
  peekGapRecoveryLookupDiagnostic,
  setGapRecoveryLookupContext,
  splitLookupKeysIntoBatches,
} from "../_shared/sec-edgar/gap-recovery-lookup-batching.ts";
import { createGapRecoveryStore } from "./store.ts";

type InHandler = (
  batch: string[],
  callIndex: number,
) => { data: unknown; error: unknown };

function dedupeKey(i: number, suffix = ""): string {
  return `sec_edgar:8-K:0000320193:${String(i).padStart(6, "0")}${suffix}`;
}

function accession(i: number): string {
  return `0000320193-26-${String(i).padStart(6, "0")}`;
}

function createCatalystInMock(handler: InHandler) {
  let callIndex = 0;
  const batchSizes: number[] = [];
  const chain = {
    select() {
      return chain;
    },
    eq() {
      return chain;
    },
    async in(_column: string, batch: string[]) {
      callIndex += 1;
      batchSizes.push(batch.length);
      return handler(batch, callIndex);
    },
  };
  return {
    client: { from: () => chain } as never,
    batchSizes,
    calls: () => callIndex,
  };
}

function createRangeMock(pages: Array<Array<{ provider_article_id: string }>>, failOnPage?: number) {
  let pageIndex = 0;
  const chain = {
    select() {
      return chain;
    },
    eq() {
      return chain;
    },
    gte() {
      return chain;
    },
    lte() {
      return chain;
    },
    order() {
      return chain;
    },
    async range(_from: number, _to: number) {
      pageIndex += 1;
      if (failOnPage === pageIndex) {
        return { data: null, error: { message: "range lookup failed", status: 500 } };
      }
      const data = pages[pageIndex - 1] ?? [];
      return { data, error: null };
    },
  };
  return { client: { from: () => chain } as never, pages: () => pageIndex };
}

Deno.test("splitLookupKeysIntoBatches caps at 100 keys", () => {
  const keys = Array.from({ length: 351 }, (_, i) => dedupeKey(i));
  const batches = splitLookupKeysIntoBatches(keys);
  assertEquals(batches.length, 4);
  assertEquals(batches[0].length, 100);
  assertEquals(batches[3].length, 51);
});

Deno.test("findExistingDedupeKeys batches 351/500/1110/2000 keys through store", async () => {
  const sizes = [351, 500, 1110, 2000];
  for (const n of sizes) {
    const mock = createCatalystInMock((batch) => ({
      data: batch.map((k) => ({ dedupe_key: k, verification_state: "verified" })),
      error: null,
    }));
    const store = createGapRecoveryStore(mock.client);
    const keys = Array.from({ length: n }, (_, i) => dedupeKey(i));
    const found = await store.findExistingDedupeKeys(keys);
    assertExists(found);
    assertEquals(found!.size, n);
    const expectedBatches = Math.ceil(n / GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH);
    assertEquals(mock.calls(), expectedBatches);
    for (const size of mock.batchSizes) {
      assertEquals(size <= GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH, true);
    }
  }
});

Deno.test("findExistingDedupeKeys deduplicates duplicate input keys", async () => {
  const mock = createCatalystInMock((batch) => ({
    data: batch.map((k) => ({ dedupe_key: k, verification_state: "verified" })),
    error: null,
  }));
  const store = createGapRecoveryStore(mock.client);
  const keys = [dedupeKey(1), dedupeKey(1), dedupeKey(2)];
  const found = await store.findExistingDedupeKeys(keys);
  assertExists(found);
  assertEquals(found!.size, 2);
  assertEquals(mock.calls(), 1);
  assertEquals(mock.batchSizes[0], 2);
});

Deno.test("findExistingDedupeKeys respects encoded size for variable-length keys", async () => {
  const longKey = `sec_edgar:8-K:0000320193:${"x".repeat(500)}`;
  const keys = Array.from({ length: 40 }, (_, i) => `${longKey}:${i}`);
  const batches = splitLookupKeysIntoBatches(keys);
  assertEquals(batches.length > 1, true);
  for (const batch of batches) {
    assertEquals(batch.length <= GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH, true);
  }
});

Deno.test("findExistingDedupeKeys fails closed on oversized-request rejection", async () => {
  const mock = createCatalystInMock((_batch, callIndex) => {
    if (callIndex === 1) {
      return { data: null, error: { message: "URI too long", status: 414 } };
    }
    return { data: [], error: null };
  });
  setGapRecoveryLookupContext({ partition_date: "2026-10-27" });
  const store = createGapRecoveryStore(mock.client);
  const keys = Array.from({ length: 150 }, (_, i) => dedupeKey(i));
  const found = await store.findExistingDedupeKeys(keys);
  assertEquals(found, null);
  const diagnostic = peekGapRecoveryLookupDiagnostic();
  assertExists(diagnostic);
  assertEquals(diagnostic!.operation, "dedupe_key_lookup");
  assertEquals(diagnostic!.partition_date, "2026-10-27");
  assertEquals(diagnostic!.error_category, "request_size");
});

Deno.test("findExistingDedupeKeys fails closed when a later lookup batch errors", async () => {
  const mock = createCatalystInMock((batch, callIndex) => {
    if (callIndex === 3) {
      return { data: null, error: { message: "statement timeout", status: 500 } };
    }
    return {
      data: batch.map((k) => ({ dedupe_key: k, verification_state: "verified" })),
      error: null,
    };
  });
  const store = createGapRecoveryStore(mock.client);
  const keys = Array.from({ length: 250 }, (_, i) => dedupeKey(i));
  const found = await store.findExistingDedupeKeys(keys);
  assertEquals(found, null);
  assertEquals(mock.calls(), 3);
});

Deno.test("findExistingDedupeKeys aggregates rows across all successful batches", async () => {
  let seen = 0;
  const mock = createCatalystInMock((batch) => {
    const data = batch.map((k) => {
      seen += 1;
      return { dedupe_key: k, verification_state: seen % 2 === 0 ? "verified" : "pending" };
    });
    return { data, error: null };
  });
  const store = createGapRecoveryStore(mock.client);
  const keys = Array.from({ length: 220 }, (_, i) => dedupeKey(i));
  const found = await store.findExistingDedupeKeys(keys);
  assertExists(found);
  assertEquals(found!.size, 220);
  assertEquals(mock.calls(), 3);
});

Deno.test("accessionKeysPresent fails closed on database error", async () => {
  const mock = createCatalystInMock((_batch, callIndex) => {
    if (callIndex === 2) return { data: null, error: { message: "db error", status: 500 } };
    return { data: [], error: null };
  });
  const store = createGapRecoveryStore(mock.client);
  const keys = Array.from({ length: 150 }, (_, i) => accession(i));
  const present = await store.accessionKeysPresent(keys);
  assertEquals(present, null);
});

Deno.test("accessionKeysInFilingDateRange paginates and fails closed", async () => {
  const page1 = Array.from({ length: 1000 }, (_, i) => ({ provider_article_id: accession(i) }));
  const page2 = [{ provider_article_id: accession(1001) }];
  const okMock = createRangeMock([page1, page2]);
  const storeOk = createGapRecoveryStore(okMock.client);
  const okSet = await storeOk.accessionKeysInFilingDateRange("2026-10-26", "2026-10-28");
  assertExists(okSet);
  assertEquals(okSet!.size, 1001);
  assertEquals(okMock.pages(), 2);

  const failMock = createRangeMock([page1, page2], 2);
  const storeFail = createGapRecoveryStore(failMock.client);
  const failSet = await storeFail.accessionKeysInFilingDateRange("2026-10-26", "2026-10-28");
  assertEquals(failSet, null);
});