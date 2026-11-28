import { supabase } from "@/integrations/supabase/client";

export type NewsletterStatusResult =
  | { kind: "ok"; subscribed: boolean; unsubscribedAt: string | null }
  | { kind: "unauthorized" }
  | { kind: "error" };

export type NewsletterMutationResult =
  | { kind: "ok"; status?: string }
  | { kind: "unauthorized" }
  | { kind: "error" };

type SessionHeadersResult =
  | { kind: "ready"; headers: HeadersInit }
  | { kind: "unauthorized" };

async function sessionHeadersForUser(expectedUserId: string): Promise<SessionHeadersResult> {
  if (!expectedUserId) return { kind: "unauthorized" };
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return { kind: "unauthorized" };
    const session = data.session;
    const token = session?.access_token;
    const sessionUserId = session?.user?.id;
    if (!token || !sessionUserId) return { kind: "unauthorized" };
    if (sessionUserId !== expectedUserId) return { kind: "unauthorized" };
    return {
      kind: "ready",
      headers: {
        "Content-Type": "application/json",
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    };
  } catch {
    return { kind: "unauthorized" };
  }
}

export async function fetchAuthenticatedNewsletterStatus(
  expectedUserId: string,
): Promise<NewsletterStatusResult> {
  const session = await sessionHeadersForUser(expectedUserId);
  if (session.kind !== "ready") return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      { method: "GET", headers: session.headers },
    );
    if (res.status === 401) return { kind: "unauthorized" };
    if (!res.ok) return { kind: "error" };
    const json = await res.json().catch(() => null);
    if (!json || typeof json.subscribed !== "boolean") return { kind: "error" };
    return {
      kind: "ok",
      subscribed: json.subscribed,
      unsubscribedAt:
        typeof json.unsubscribed_at === "string" ? json.unsubscribed_at : null,
    };
  } catch {
    return { kind: "error" };
  }
}

export async function subscribeAuthenticatedNewsletter(
  expectedUserId: string,
  options?: { consent?: boolean },
): Promise<NewsletterMutationResult> {
  const session = await sessionHeadersForUser(expectedUserId);
  if (session.kind !== "ready") return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      {
        method: "POST",
        headers: session.headers,
        body: JSON.stringify({ action: "subscribe", consent: options?.consent === true }),
      },
    );
    if (res.status === 401) return { kind: "unauthorized" };
    if (!res.ok) return { kind: "error" };
    const json = await res.json().catch(() => ({}));
    return { kind: "ok", status: typeof json?.status === "string" ? json.status : undefined };
  } catch {
    return { kind: "error" };
  }
}

export async function unsubscribeAuthenticatedNewsletter(
  expectedUserId: string,
): Promise<NewsletterMutationResult> {
  const session = await sessionHeadersForUser(expectedUserId);
  if (session.kind !== "ready") return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      {
        method: "POST",
        headers: session.headers,
        body: JSON.stringify({ action: "unsubscribe" }),
      },
    );
    if (res.status === 401) return { kind: "unauthorized" };
    if (!res.ok) return { kind: "error" };
    return { kind: "ok" };
  } catch {
    return { kind: "error" };
  }
}