export type PennyHandoffUpsertRpcReason =
  | "inserted"
  | "updated"
  | "invalid_body"
  | "revoked"
  | "already_current"
  | "stale_generation";

export type PennyHandoffUpsertRowOutcome =
  | { status: "applied"; reason: "inserted" | "updated" }
  | { status: "not_applied"; reason: Exclude<PennyHandoffUpsertRpcReason, "inserted" | "updated"> }
  | { status: "transport_failure"; httpStatus: number; detail: string | null };

export type PennyHandoffPersistSummary = {
  attempted: number;
  applied: number;
  inserted: number;
  updated: number;
  already_current: number;
  rejected: number;
  transport_failures: number;
  outcomes: PennyHandoffUpsertRowOutcome[];
};