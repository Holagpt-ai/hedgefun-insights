import {
  COMMUNITY_CONSENT_VERSION,
  COMMUNITY_WAITLIST_SOURCE,
  isCommunityWaitlistBackendEnabled,
} from "@/config/community.config";
import { supabase } from "@/integrations/supabase/client";

export type CommunityWaitlistStatus =
  | "enrolled"
  | "duplicate"
  | "invalid"
  | "consent_required"
  | "unavailable"
  | "unauthorized"
  | "error";

export function communityWaitlistAcknowledged(status: CommunityWaitlistStatus): boolean {
  return status === "enrolled" || status === "duplicate";
}

export async function enrollInCommunityWaitlist(
  email: string,
  options?: { consent?: boolean; source?: string },
): Promise<{ status: CommunityWaitlistStatus }> {
  if (!isCommunityWaitlistBackendEnabled()) {
    return { status: "unavailable" };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !emailRegex.test(trimmed)) {
    return { status: "invalid" };
  }
  if (options?.consent !== true) {
    return { status: "consent_required" };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { status: "unauthorized" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${accessToken}`,
  };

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
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !json || json.ok !== true) {
      const code = typeof json?.status === "string" ? json.status : typeof json?.code === "string" ? json.code : "error";
      if (code === "invalid" || code === "invalid_email") return { status: "invalid" };
      if (code === "consent_required") return { status: "consent_required" };
      if (res.status === 401 || code === "auth_required") return { status: "unauthorized" };
      return { status: "error" };
    }
    if (json.status !== "enrolled" && json.status !== "duplicate") {
      return { status: "error" };
    }
    return {
      status: json.status === "duplicate" ? "duplicate" : "enrolled",
    };
  } catch {
    return { status: "error" };
  }
}

export async function withdrawFromCommunityWaitlist(
  email: string,
): Promise<{ status: "withdrawn" | "unavailable" | "unauthorized" | "error" }> {
  if (!isCommunityWaitlistBackendEnabled()) {
    return { status: "unavailable" };
  }
  const trimmed = email.trim().toLowerCase();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { status: "unauthorized" };
  }
  try {
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/community-waitlist-withdraw`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ email: trimmed, consent_version: COMMUNITY_CONSENT_VERSION }),
      },
    );
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !json || json.ok !== true || json.status !== "withdrawn") {
      return { status: "error" };
    }
    return { status: "withdrawn" };
  } catch {
    return { status: "error" };
  }
}