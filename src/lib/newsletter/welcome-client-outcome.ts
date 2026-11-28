export type PublicNewsletterClientStatus =
  | "success"
  | "duplicate"
  | "error";

export function mapNewsletterWelcomeResponse(
  resOk: boolean,
  json: Record<string, unknown> | null,
): PublicNewsletterClientStatus {
  if (resOk && json?.success === true && json?.welcome_sent === true) {
    return "success";
  }
  if (resOk && json?.status === "duplicate") return "duplicate";
  return "error";
}