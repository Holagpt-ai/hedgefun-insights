import { hasValidNewsletterConsent } from "@/lib/newsletter/consent";
import { mapNewsletterWelcomeResponse } from "@/lib/newsletter/welcome-client-outcome";
import { trackNewsletterSubscription } from "@/lib/analytics/conversion-events";

export type NewsletterSubscribeStatus =
  | "success"
  | "duplicate"
  | "subscribed_welcome_pending"
  | "invalid"
  | "consent_required"
  | "error";

export function newsletterSubscriptionAcknowledged(status: NewsletterSubscribeStatus): boolean {
  return (
    status === "success" ||
    status === "duplicate" ||
    status === "subscribed_welcome_pending"
  );
}

export async function subscribeToNewsletter(
  email: string,
  source: string,
  options?: { consent?: boolean },
): Promise<{ status: NewsletterSubscribeStatus }> {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email.trim())) {
    return { status: "invalid" };
  }
  if (!hasValidNewsletterConsent(options?.consent)) {
    return { status: "consent_required" };
  }

  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-welcome`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          source,
          consent: true,
          consent_version: "market-bullets-v1",
        }),
      }
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const outcome = mapNewsletterWelcomeResponse(res.ok, json);
    if (outcome === "success") {
      trackNewsletterSubscription({ source, status: "success" });
      return { status: "success" };
    }
    if (outcome === "duplicate") {
      trackNewsletterSubscription({ source, status: "duplicate" });
      return { status: "duplicate" };
    }
    if (outcome === "subscribed_welcome_failed") {
      trackNewsletterSubscription({ source, status: "subscribed_welcome_pending" });
      return { status: "subscribed_welcome_pending" };
    }
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}
