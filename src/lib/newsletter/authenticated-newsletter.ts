import { supabase } from "@/integrations/supabase/client";

export type NewsletterStatusResult =
  | { kind: "ok"; subscribed: boolean; unsubscribedAt: string | null }
  | { kind: "unauthorized" }
  | { kind: "error" };

export type NewsletterMutationResult =
  | { kind: "ok"; status?: string }
  | { kind: "unauthorized" }
  | { kind: "error" };

async function authHeaders(): Promise<HeadersInit | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return {
    "Content-Type": "application/json",
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchAuthenticatedNewsletterStatus(): Promise<NewsletterStatusResult> {
  const headers = await authHeaders();
  if (!headers) return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      { method: "GET", headers },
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

export async function subscribeAuthenticatedNewsletter(options?: {
  consent?: boolean;
}): Promise<NewsletterMutationResult> {
  const headers = await authHeaders();
  if (!headers) return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      {
        method: "POST",
        headers,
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

export async function unsubscribeAuthenticatedNewsletter(): Promise<NewsletterMutationResult> {
  const headers = await authHeaders();
  if (!headers) return { kind: "unauthorized" };
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
      {
        method: "POST",
        headers,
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