import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMUNITY_CONSENT_VERSION = "community-waitlist-v1";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const consent = body.consent === true;
    const source = typeof body.source === "string" ? body.source : "community_waitlist";

    if (!email || !EMAIL_RE.test(email)) {
      return json({ ok: false, status: "invalid" }, 400);
    }
    if (!consent) {
      return json({ ok: false, status: "consent_required" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
      const userClient = createClient(supabaseUrl, anon, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data } = await userClient.auth.getUser();
      userId = data.user?.id ?? null;
    }

    const { data, error } = await admin.rpc("community_waitlist_enroll_v1", {
      p_email: email,
      p_user_id: userId,
      p_consent_version: COMMUNITY_CONSENT_VERSION,
      p_source: source,
    });

    if (error) {
      console.error("[community-waitlist-enroll]", error.message);
      return json({ ok: false, status: "error" }, 500);
    }

    const row = data as Record<string, unknown> | null;
    if (!row?.ok) {
      return json({ ok: false, status: row?.code ?? "error" }, 400);
    }

    const status = row.status === "duplicate" ? "duplicate" : "enrolled";
    return json({ ok: true, status }, 200);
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