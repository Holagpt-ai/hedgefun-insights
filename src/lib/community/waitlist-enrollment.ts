import { COMMUNITY_CONSENT_VERSION, COMMUNITY_WAITLIST_SOURCE } from "@/config/community.config";
import { supabase } from "@/integrations/supabase/client";

export type CommunityWaitlistStatus =
  | "enrolled"
  | "duplicate"
  | "invalid"
  | "consent_required"
  | "error";

export function communityWaitlistAcknowledged(status: CommunityWaitlistStatus): boolean {
  return status === "enrolled" || status === "duplicate";
}

export async function enrollInCommunityWaitlist(
  email: string,
  options?: { consent?: boolean; source?: string },
): Promise<{ status: CommunityWaitlistStatus }> {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !emailRegex.test(trimmed)) {
    return { status: "invalid" };
  }
  if (options?.consent !== true) {
    return { status: "consent_required" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/community-waitlist-enroll`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: trimmed,
          consent: true,
          consent_version: COMMUNITY_CONSENT_VERSION,
          source: options?.source ?? COMMUNITY_WAITLIST_SOURCE,
        }),
      },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json.ok === false) {
      const status = typeof json.status === "string" ? json.status : "error";
      if (status === "invalid" || status === "consent_required") {
        return { status: status as CommunityWaitlistStatus };
      }
      return { status: "error" };
    }
    return {
      status: json.status === "duplicate" ? "duplicate" : "enrolled",
    };
  } catch {
    return { status: "error" };
  }
}