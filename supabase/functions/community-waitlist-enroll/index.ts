import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMUNITY_CONSENT_VERSION = "community-waitlist-v1";
const MAX_BODY_BYTES = 2048;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ ok: false, status: "error" }, 405);
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return json({ ok: false, status: "error" }, 413);
  }

  try {
    const body = JSON.parse(raw) as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const consent = body.consent === true;
    const consentVersion = typeof body.consent_version === "string" ? body.consent_version : "";
    const source = typeof body.source === "string" ? body.source : "community_waitlist";

    if (!email || !EMAIL_RE.test(email)) {
      return json({ ok: false, status: "invalid" }, 400);
    }
    if (!consent || consentVersion !== COMMUNITY_CONSENT_VERSION) {
      return json({ ok: false, status: "consent_required" }, 400);
    }
    if (source !== "community_waitlist") {
      return json({ ok: false, status: "error" }, 400);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ ok: false, status: "error" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user?.id) {
      return json({ ok: false, status: "error" }, 401);
    }

    const accountEmail = userData.user.email?.trim().toLowerCase();
    if (!accountEmail || accountEmail !== email) {
      return json({ ok: false, status: "error" }, 403);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data, error } = await admin.rpc("community_waitlist_enroll_v1", {
      p_email: email,
      p_user_id: userData.user.id,
      p_consent_version: COMMUNITY_CONSENT_VERSION,
      p_source: source,
    });

    if (error) {
      console.error("[community-waitlist-enroll]", error.message);
      return json({ ok: false, status: "error" }, 500);
    }

    const row = data as Record<string, unknown> | null;
    if (!row?.ok) {
      return json({ ok: false, status: "error" }, 400);
    }

    const status = row.status === "duplicate" ? "duplicate" : "enrolled";
    return json({ ok: true, status, enrollment_id: row.enrollment_id }, 200);
  } catch (e) {
    console.error("[community-waitlist-enroll]", e);
    return json({ ok: false, status: "error" }, 500);
  }
});

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}