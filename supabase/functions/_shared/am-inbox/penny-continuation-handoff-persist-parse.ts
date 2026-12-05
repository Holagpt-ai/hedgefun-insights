import type {
  PennyHandoffUpsertRowOutcome,
} from "./penny-continuation-handoff-persist-types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseUpsertRpcPayload(body: unknown): Record<string, unknown> | null {
  if (!isRecord(body)) return null;
  if (isRecord(body.result)) return body.result;
  if ("applied" in body) return body;
  return null;
}

export function classifyPennyHandoffUpsertRpcBody(
  httpStatus: number,
  body: unknown,
): PennyHandoffUpsertRowOutcome {
  if (httpStatus < 200 || httpStatus >= 300) {
    return {
      status: "transport_failure",
      httpStatus,
      detail: isRecord(body) && typeof body.error === "string" ? body.error : null,
    };
  }

  const payload = parseUpsertRpcPayload(body);
  if (!payload) {
    return {
      status: "transport_failure",
      httpStatus,
      detail: "missing_rpc_payload",
    };
  }

  if (payload.applied === true) {
    const reason = payload.reason;
    if (reason === "inserted" || reason === "updated") {
      return { status: "applied", reason };
    }
    return { status: "not_applied", reason: "invalid_body" };
  }

  const rejectReason = payload.reason;
  if (
    rejectReason === "invalid_body" ||
    rejectReason === "revoked" ||
    rejectReason === "already_current" ||
    rejectReason === "stale_generation"
  ) {
    return { status: "not_applied", reason: rejectReason };
  }

  return { status: "not_applied", reason: "invalid_body" };
}