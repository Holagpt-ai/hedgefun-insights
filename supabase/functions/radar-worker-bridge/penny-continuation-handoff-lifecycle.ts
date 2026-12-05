import {
  PENNY_CONTINUATION_HANDOFF_EXPIRE_STALE_RPC,
  PENNY_CONTINUATION_HANDOFF_REVOKE_RPC,
} from "../_shared/config/penny-continuation-persistence.config.ts";
import type { PennyContinuationHandoffLifecycle } from "../_shared/am-inbox/capture-penny-continuation-from-v22.ts";

function readRpcBoolean(body: unknown): boolean {
  if (body === null || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  if (typeof record.result === "boolean") return record.result;
  if (typeof record.ok === "boolean" && record.result === false) return false;
  return record.result === true;
}

function readRpcInteger(body: unknown): number {
  if (body === null || typeof body !== "object") return 0;
  const record = body as Record<string, unknown>;
  const value = record.result;
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.trunc(value));
  return 0;
}

export function createPennyContinuationHandoffLifecycle(
  rpc: (name: string, args: Record<string, unknown>) => Promise<Response>,
): PennyContinuationHandoffLifecycle {
  return {
    revoke: async (symbol, sourceSessionDate) => {
      const res = await rpc(PENNY_CONTINUATION_HANDOFF_REVOKE_RPC, {
        p_symbol: symbol,
        p_source_session_date: sourceSessionDate,
      });
      if (res.status < 200 || res.status >= 300) return false;
      try {
        return readRpcBoolean(await res.json());
      } catch {
        return false;
      }
    },
    expireStale: async (asOfSessionDate) => {
      const res = await rpc(PENNY_CONTINUATION_HANDOFF_EXPIRE_STALE_RPC, {
        p_as_of_session_date: asOfSessionDate,
      });
      if (res.status < 200 || res.status >= 300) return 0;
      try {
        return readRpcInteger(await res.json());
      } catch {
        return 0;
      }
    },
  };
}