export type PublicNewsletterClientStatus =
  | "success"
  | "duplicate"
  | "subscribed_welcome_failed"
  | "error";

export function mapNewsletterWelcomeResponse(
  resOk: boolean,
  json: Record<string, unknown> | null,
): PublicNewsletterClientStatus {
  if (resOk && json?.status === "duplicate") return "duplicate";
  if (resOk && json?.success === true && json?.subscription_persisted === true &&
    json?.welcome_delivery === "disabled") return "success";
  if (resOk && json?.success === true && json?.welcome_sent === true) {
    return "success";
  }
  if (
    resOk &&
    json?.success === true &&
    json?.subscription_persisted === true &&
    json?.welcome_sent === false
  ) {
    return "subscribed_welcome_failed";
  }
  return "error";
}