import type { BrokerHistoricalExecution } from "@/lib/broker-connectivity/types";
import type { JournalDb } from "@/journal/ledger/saveTrade";
import { buildJournalSavePayload } from "@/journal/ledger/persist-contract";
import type { TradeInput } from "@/journal/calc/types";
import {
  JOURNAL_IMPORT_FINALIZE_RPC,
  JOURNAL_IMPORT_ROLLBACK_RPC,
  JOURNAL_IMPORT_ROW_RPC,
  JOURNAL_IMPORT_START_RPC,
  type ImportCounts,
  type ImportJobStatus,
  type RunCsvImportResult,
} from "@/journal/import/import-service";
import { IMPORT_SOURCE_BROKER } from "./broker-import-identity";
import { normalizeBrokerExecution } from "./normalize-broker-execution";

/** Broker fills require position context server-side before journal_save_trade_v1. */
export const BROKER_TRADE_MATERIALIZATION_ENABLED = false;

export type RunBrokerExecutionImportOptions = {
  userId: string;
  journalAccountId: string;
  providerId: string;
  externalAccountId: string;
  client: JournalDb;
  executions: BrokerHistoricalExecution[];
};

const EMPTY_COUNTS: ImportCounts = {
  total_count: 0,
  imported_count: 0,
  failed_count: 0,
  invalid_count: 0,
  duplicate_count: 0,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function countsFrom(value: Record<string, unknown> | null): ImportCounts {
  if (!value) return { ...EMPTY_COUNTS };
  return {
    total_count: asNumber(value.total_count),
    imported_count: asNumber(value.imported_count),
    failed_count: asNumber(value.failed_count),
    invalid_count: asNumber(value.invalid_count),
    duplicate_count: asNumber(value.duplicate_count),
  };
}

function validateTrustedImportScope(options: RunBrokerExecutionImportOptions): string | null {
  if (!options.userId?.trim()) return "unauthenticated";
  if (!options.journalAccountId?.trim()) return "journal_account_required";
  if (!options.providerId?.trim()) return "provider_required";
  if (!options.externalAccountId?.trim()) return "external_account_required";
  return null;
}

export async function runBrokerExecutionImport(
  options: RunBrokerExecutionImportOptions,
): Promise<RunCsvImportResult> {
  const scopeError = validateTrustedImportScope(options);
  if (scopeError) {
    return {
      ok: false,
      error: "Import was not confirmed: broker import scope is invalid.",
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

  const normalized = options.executions.map((execution) =>
    normalizeBrokerExecution({
      execution,
      userId: options.userId,
      providerId: options.providerId,
      journalAccountId: options.journalAccountId,
      expectedExternalAccountId: options.externalAccountId,
    }),
  );

  const startRows = normalized.map((row, index) => {
    if (row.errors.length > 0) {
      return {
        row_index: index + 1,
        raw: { externalExecutionId: row.externalExecutionId },
        parsed: { errors: row.errors, fingerprint: row.identityKey },
        identity_key: row.identityKey,
        external_id: row.externalExecutionId,
        status: "invalid",
        error_code: row.errors[0] ?? "invalid",
        error_message: row.errors.join(","),
      };
    }

    if (!BROKER_TRADE_MATERIALIZATION_ENABLED) {
      return {
        row_index: index + 1,
        raw: { externalExecutionId: row.externalExecutionId },
        parsed: {
          stagingExecution: row.stagingExecution,
          fingerprint: row.identityKey,
          tradeMaterialization: "disabled",
        },
        identity_key: row.identityKey,
        external_id: row.externalExecutionId,
        status: "invalid",
        error_code: "trade_materialization_disabled",
        error_message: "Broker execution staged; trade materialization inactive.",
      };
    }

    return {
      row_index: index + 1,
      raw: { externalExecutionId: row.externalExecutionId },
      parsed: { errors: row.errors, fingerprint: row.identityKey },
      identity_key: row.identityKey,
      external_id: row.externalExecutionId,
      status: "invalid",
      error_code: row.errors[0] ?? "trade_materialization_disabled",
      error_message: row.errors.length ? row.errors.join(",") : "trade materialization inactive",
    };
  });

  const started = await options.client.rpc(JOURNAL_IMPORT_START_RPC, {
    p_payload: {
      source: IMPORT_SOURCE_BROKER,
      filename: `${options.providerId}-sync`,
      user_id: "ignored-client-user-id",
      rows: startRows,
    },
  });
  const startData = asRecord(started.data);
  const jobId = asString(startData?.job_id);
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

  if (BROKER_TRADE_MATERIALIZATION_ENABLED) {
    const rowError = await persistPendingBrokerRows({
      client: options.client,
      jobId,
      startedRows,
      normalized,
    });
    if (rowError) {
      await options.client.rpc(JOURNAL_IMPORT_ROLLBACK_RPC, { p_job_id: jobId });
      return {
        ok: false,
        error: rowError,
        jobId,
        counts: { ...EMPTY_COUNTS },
        shouldHideDemo: false,
        shouldRefresh: false,
      };
    }
  }

  const finalized = await options.client.rpc(JOURNAL_IMPORT_FINALIZE_RPC, {
    p_job_id: jobId,
  });
  const finalData = asRecord(finalized.data);
  if (finalized.error || !finalData || finalData.ok === false) {
    return {
      ok: false,
      error: "Import was not confirmed.",
      jobId,
      counts: { ...EMPTY_COUNTS },
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }

  const counts = countsFrom(finalData);
  const status = (asString(finalData.status) ?? "failed") as ImportJobStatus;
  const materializationInactive = !BROKER_TRADE_MATERIALIZATION_ENABLED;
  const confirmedImport = counts.imported_count > 0;

  if (materializationInactive && normalized.some((row) => row.stagingExecution)) {
    return {
      ok: true,
      jobId,
      status: status === "completed" ? "completed_with_errors" : status,
      counts,
      error:
        "Broker trade materialization inactive; executions registered as staged import rows only.",
      shouldHideDemo: false,
      shouldRefresh: false,
    };
  }

  return {
    ok: confirmedImport || status === "completed" || status === "completed_with_errors",
    jobId,
    status,
    counts,
    shouldHideDemo: confirmedImport,
    shouldRefresh: confirmedImport,
  };
}

async function persistPendingBrokerRows(input: {
  client: JournalDb;
  jobId: string;
  startedRows: Array<Record<string, unknown>>;
  normalized: Array<{
    trade: TradeInput | null;
    externalExecutionId: string;
    identityKey: string;
  }>;
}): Promise<string | null> {
  const pending = input.startedRows.filter((row) => asString(row.status) === "pending");
  for (const startedRow of pending) {
    const rowId = asString(startedRow.id);
    const line = asNumber(startedRow.row_index);
    const parsedRow = input.normalized[line - 1];
    if (!rowId || !parsedRow?.trade) continue;

    const payload = buildJournalSavePayload({
      ...parsedRow.trade,
      importJobId: input.jobId,
      source: "import",
    });
    const rowResult = await input.client.rpc(JOURNAL_IMPORT_ROW_RPC, {
      p_job_id: input.jobId,
      p_row_id: rowId,
      p_payload: payload,
    });
    if (rowResult.error) {
      return "Import was not confirmed: row persistence failed.";
    }
    const rowData = asRecord(rowResult.data);
    if (!rowData) {
      return "Import was not confirmed: malformed row RPC response.";
    }
    const rowStatus = asString(rowData.status);
    if (rowData.ok === false) {
      return "Import was not confirmed: row persistence rejected.";
    }
    if (rowStatus === "failed") {
      return "Import was not confirmed: row persistence failed.";
    }
  }
  return null;
}