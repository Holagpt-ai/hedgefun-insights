import { resendNewsletterEnvelope } from "../email/sender-config.ts";

export async function sendNewsletterResendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  providerIdempotencyKey: string;
  env?: Record<string, string | undefined>;
}): Promise<{ ok: true; providerMessageId: string } | { ok: false; error: string }> {
  const apiKey = (input.env ?? Deno.env.toObject()).RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not configured" };
  const envelope = resendNewsletterEnvelope(input.env ?? Deno.env.toObject());
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.providerIdempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: envelope.from,
      ...(envelope.reply_to ? { reply_to: envelope.reply_to } : {}),
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const payload = (await res.json()) as { id?: string };
  return { ok: true, providerMessageId: payload.id ?? "accepted" };
}