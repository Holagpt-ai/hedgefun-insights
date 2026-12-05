import { trackEvent } from "@/lib/analytics";

const DEDUPE_MS = 2_000;
const lastFired = new Map<string, number>();

function shouldEmit(key: string, nowMs = Date.now()): boolean {
  const prev = lastFired.get(key);
  if (prev != null && nowMs - prev < DEDUPE_MS) return false;
  lastFired.set(key, nowMs);
  return true;
}

export function trackSignupInitiated(source: string) {
  if (!shouldEmit(`signup_initiated:${source}`)) return;
  trackEvent("signup_initiated", { source });
}

export function trackSignupCompleted(source: string) {
  if (!shouldEmit(`signup_complete:${source}`)) return;
  trackEvent("signup_complete", { source });
}

export function trackNewsletterSubscription(input: {
  source: string;
  status: string;
}) {
  const key = `newsletter_subscribe:${input.source}:${input.status}`;
  if (!shouldEmit(key)) return;
  trackEvent("newsletter_subscribe", {
    source: input.source,
    status: input.status,
  });
}

export function resetConversionEventDedupeForTests() {
  lastFired.clear();
}