import { supabase } from "@/integrations/supabase/client";

export type NewsletterSelfServiceStatus = {
  subscribed: boolean;
  unsubscribedAt: string | null;
};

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

export async function fetchAuthenticatedNewsletterStatus(): Promise<
  NewsletterSelfServiceStatus | null
> {
  const headers = await authHeaders();
  if (!headers) return null;
  const res = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
    { method: "GET", headers },
  );
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  if (!json || typeof json.subscribed !== "boolean") return null;
  return {
    subscribed: json.subscribed,
    unsubscribedAt:
      typeof json.unsubscribed_at === "string" ? json.unsubscribed_at : null,
  };
}

export async function subscribeAuthenticatedNewsletter(): Promise<
  "success" | "unauthorized" | "error"
> {
  const headers = await authHeaders();
  if (!headers) return "unauthorized";
  const res = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "subscribe" }),
    },
  );
  if (res.status === 401) return "unauthorized";
  return res.ok ? "success" : "error";
}

export async function unsubscribeAuthenticatedNewsletter(): Promise<
  "success" | "unauthorized" | "error"
> {
  const headers = await authHeaders();
  if (!headers) return "unauthorized";
  const res = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/newsletter-manage`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "unsubscribe" }),
    },
  );
  if (res.status === 401) return "unauthorized";
  return res.ok ? "success" : "error";
}