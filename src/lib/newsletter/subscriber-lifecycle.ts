/** Pure helpers for newsletter_subscribers rows — mirrored in Edge _shared. */

export type SubscriberSnapshot = {
  unsubscribed_at: string | null;
};

export type SubscriberListPhase =
  | "not_on_list"
  | "active"
  | "unsubscribed";

export function classifySubscriberRow(
  row: SubscriberSnapshot | null | undefined,
): SubscriberListPhase {
  if (!row) return "not_on_list";
  if (row.unsubscribed_at == null) return "active";
  return "unsubscribed";
}

export function shouldSendWelcomeEmail(
  phase: Exclude<SubscriberListPhase, "active">,
): boolean {
  return phase === "not_on_list" || phase === "unsubscribed";
}

/** After a conditional resubscribe update, decide whether welcome email is still appropriate. */
export function interpretConcurrentResubscribe(params: {
  transitionRow: unknown;
  currentRow: SubscriberSnapshot | null | undefined;
}): "send_welcome" | "duplicate_active" | "failed" {
  if (params.transitionRow) return "send_welcome";
  if (classifySubscriberRow(params.currentRow) === "active") return "duplicate_active";
  return "failed";
}