import { timingSafeMatch } from "../timing-safe.ts";
import { resendNewsletterEnvelope } from "../email/sender-config.ts";
import { hasDurableNewsletterConsent } from "./consent.ts";
import { canRetryRecipient, type DispatchEdition, type NewsletterDispatchStore } from "./dispatch-batch.ts";
import { injectRecipientUnsubscribeFooter } from "./unsubscribe-link.ts";

export function welcomeHtmlFor(unsubscribeUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#f8fafc;">
<div style="max-width:560px;margin:40px auto;font-family:Arial,sans-serif;">
  <div style="background:#0f172a;padding:24px 32px;border-radius:8px 8px 0 0;">
    <span style="font-size:20px;font-weight:700;color:#fff;">Stocksist<span style="color:#1d4ed8;">.</span></span>
  </div>
  <div style="background:#fff;padding:32px;border:1px solid #e2e8f0;border-top:0;">
    <h1 style="margin:0 0 16px;font-size:22px;color:#0f172a;">You're in. Welcome to Market Bullets.</h1>
    <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;">You are subscribed to Stocksist Market Bullets. Edition delivery is released when operator-authorized campaigns run; we will email you when the next edition is available.</p>
    <a href="https://stocksist.com" style="display:inline-block;background:#1d4ed8;color:#fff;font-size:15px;font-weight:600;padding:12px 28px;border-radius:6px;text-decoration:none;">Open Stocksist →</a>
  </div>
  <div style="padding:16px 32px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 8px 8px;background:#f8fafc;">
    <p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">You're receiving this because you subscribed at stocksist.com.<br>© 2026 Stocksist · <a href="${unsubscribeUrl}" style="color:#94a3b8;">Unsubscribe</a></p>
  </div>
</div>
</body>
</html>`;
}

type Env = Record<string, string | undefined>;
const sample = "https://stocksist.com/unsubscribe?preview=1";

// Preview is a separate, operator-only path even when live delivery is disabled.
// A malformed preview request must never silently execute a live action.
export async function requestMode(req: Request, body: unknown, env: Env, dispatch: boolean) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "invalid";
  const fields = body as Record<string, unknown>;
  const url = new URL(req.url);
  if (Object.keys(fields).some((k) => /^(?:dry[-_]?run|preview|mode)$/i.test(k) && k !== "dry_run") ||
    [...url.searchParams.keys()].some((k) => /^(?:dry[-_]?run|preview|mode)$/i.test(k)) ||
    ("dry_run" in fields && typeof fields.dry_run !== "boolean")) return "invalid";
  const dry = fields.dry_run === true;
  if (!dispatch && !dry && req.headers.has("x-newsletter-delivery-authorization")) return "invalid";
  if (dry || dispatch) {
    const supplied = req.headers.get("x-newsletter-delivery-authorization") ?? "";
    if (!env.NEWSLETTER_DELIVERY_OPERATOR_SECRET?.trim() || !supplied || !await timingSafeMatch(supplied, env.NEWSLETTER_DELIVERY_OPERATOR_SECRET)) return "unauthorized";
  }
  return dry ? "preview" : "live";
}

function diagnostics(env: Env) {
  const envelope = resendNewsletterEnvelope(env);
  return {
    dry_run: true, attempted: 0, sent: 0, delivery_executed: false,
    resend_key_present: Boolean(env.RESEND_API_KEY?.trim()),
    using_legacy_domain: envelope.using_legacy_domain,
    send_domain: envelope.send_domain,
    provider_contacted: false,
  };
}

export function previewWelcome(env: Env) {
  const html = welcomeHtmlFor(sample);
  return { ...diagnostics(env), subscription_persisted: false, welcome_sent: false,
    template_ready: html.includes(sample) && html.includes("Market Bullets") };
}

export async function previewEdition(
  env: Env, edition: DispatchEdition, limit: number,
  store: Pick<NewsletterDispatchStore, "listOutstandingCandidates">,
) {
  const recipients = await store.listOutstandingCandidates({
    editionId: edition.id, editionKey: edition.edition_key, limit,
  });
  const eligible = recipients.filter((r) => hasDurableNewsletterConsent(r) &&
    canRetryRecipient(r.ledger_status, r.attempt_count, r.claimed_at)).length;
  const html = edition.html_body ?? "";
  const text = edition.text_body ?? "";
  const formatted = injectRecipientUnsubscribeFooter(html, text, sample);
  return {
    ...diagnostics(env), batch_limit: limit, candidates_in_batch: recipients.length,
    eligible_in_batch: eligible, excluded_in_batch: recipients.length - eligible,
    template_ready: Boolean(edition.subject?.trim() && html.trim() && text.trim() &&
      formatted.html.includes(sample) && formatted.text.includes(sample)),
  };
}
