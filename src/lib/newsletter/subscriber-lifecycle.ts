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