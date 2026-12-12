import type { BrokerHistoricalExecution } from "@/lib/broker-connectivity/types";
import type { JournalDb } from "@/journal/ledger/saveTrade";
import { buildJournalSavePayload } from "@/journal/ledger/persist-contract";
import {
  JOURNAL_IMPORT_FINALIZE_RPC,
  JOURNAL_IMPORT_ROW_RPC,
  JOURNAL_IMPORT_START_RPC,
  type ImportCounts,
  type RunCsvImportResult,
} from "@/journal/import/import-service";
import { IMPORT_SOURCE_BROKER } from "./broker-import-identity";
import { normalizeBrokerExecutionToTrade } from "./normalize-broker-execution";

export type RunBrokerExecutionImportOptions = {
  userId: string;
  journalAccountId: string;
  providerId: string;
  client: JournalDb;
  executions: BrokerHistoricalExecution[];
};

function countsFrom(value: Record<string, unknown> | null): ImportCounts {
  if (!value) return { ...EMPTY_COUNTS };
  return {
    total_count: Number(value.total_count ?? 0),
    imported_count: Number(value.imported_count ?? 0),
    failed_count: Number(value.failed_count ?? 0),
    invalid_count: Number(value.invalid_count ?? 0),
    duplicate_count: Number(value.duplicate_count ?? 0),
  };
}

const EMPTY_COUNTS: ImportCounts = {
  total_count: 0,
  imported_count: 0,
  failed_count: 0,
  invalid_count: 0,
  duplicate_count: 0,
};

export async function runBrokerExecutionImport(
  options: RunBrokerExecutionImportOptions,
): Promise<RunCsvImportResult> {
  if (!options.userId) {
    return {
      ok: false,
      error: "Import was not confirmed: an authenticated session is required.",
      counts: { ...EMPTY_COUNTS },
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }
  if (typeof options.client.rpc !== "function") {
    return {
      ok: false,
      error: "Import was not confirmed: the import RPC is unavailable.",
      counts: { ...EMPTY_COUNTS },
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }

  const normalized = options.executions.map((execution, index) =>
    normalizeBrokerExecutionToTrade({
      execution,
      userId: options.userId,
      providerId: options.providerId,
      journalAccountId: options.journalAccountId,
    })
  );

  const startRows = normalized.map((row, index) => ({
    row_index: index + 1,
    raw: { externalExecutionId: row.externalExecutionId },
    parsed: row.trade
      ? {
        symbol: row.trade.symbol,
        direction: row.trade.direction,
        externalId: row.externalExecutionId,
        fingerprint: row.identityKey,
      }
      : { errors: row.errors, fingerprint: row.identityKey },
    identity_key: row.identityKey,
    external_id: row.externalExecutionId,
    status: row.trade ? "pending" : "invalid",
    error_code: row.errors[0] ?? null,
    error_message: row.errors.length ? row.errors.join(",") : null,
  }));

  const asRecord = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === "object" ? (value as Record<string, unknown>) : null;

  const started = await options.client.rpc(JOURNAL_IMPORT_START_RPC, {
    p_payload: {
      source: IMPORT_SOURCE_BROKER,
      filename: `${options.providerId}-sync`,
      user_id: "ignored-client-user-id",
      rows: startRows,
    },
  });
  const startData = asRecord(started.data);
  const jobId = typeof startData?.job_id === "string" ? startData.job_id : null;
  if (started.error || !jobId) {
    return {
      ok: false,
      error: "Import was not confirmed.",
      counts: { ...EMPTY_COUNTS },
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }

  const startedRows = Array.isArray(startData?.rows)
    ? (startData!.rows as Array<Record<string, unknown>>)
    : [];

  for (const startedRow of startedRows) {
    const rowId = typeof startedRow.id === "string" ? startedRow.id : null;
    const line = Number(startedRow.row_index);
    const parsedRow = normalized[line - 1];
    if (!rowId || !parsedRow?.trade) continue;
    const payload = buildJournalSavePayload({
      ...parsedRow.trade,
      importJobId: jobId,
      source: "import",
    });
    await options.client.rpc(JOURNAL_IMPORT_ROW_RPC, {
      p_job_id: jobId,
      p_row_id: rowId,
      p_payload: payload,
    });
  }

  const finalized = await options.client.rpc(JOURNAL_IMPORT_FINALIZE_RPC, {
    p_job_id: jobId,
  });
  const finalData = asRecord(finalized.data);
  if (finalized.error || finalData?.ok === false) {
    return {
      ok: false,
      error: "Import was not confirmed.",
      jobId,
      counts: { ...EMPTY_COUNTS },
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }

  return {
    ok: true,
    jobId,
    status: "completed",
    counts: countsFrom(finalData),
    shouldHideDemo: false,
    shouldRefresh: true,
  };
}