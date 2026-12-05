import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  anonymizedDeletedEmail,
  isRecentAuth,
  isValidDeletionConfirmation,
} from "../_shared/account/deletion-policy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "Unauthorized" }, 401);
  }

  let body: { confirmation?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (!isValidDeletionConfirmation(body?.confirmation)) {
    return json({ error: "Invalid confirmation" }, 400);
  }

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();
  if (userError || !user?.id) {
    return json({ error: "Unauthorized" }, 401);
  }

  const userId = user.id;
  const lastSignIn = user.last_sign_in_at ?? undefined;
  if (!isRecentAuth(lastSignIn)) {
    return json(
      {
        error: "Recent authentication required",
        code: "reauth_required",
        message: "Sign in again (or confirm your password) before deleting your account.",
      },
      403,
    );
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: prior } = await admin
    .from("account_deletion_requests")
    .select("status, completed_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (prior?.status === "completed") {
    return json({ success: true, status: "already_completed" });
  }
  if (prior?.status === "processing") {
    return json({ message: "Deletion already in progress." }, 202);
  }

  const nowIso = new Date().toISOString();
  const { error: upsertErr } = await admin.from("account_deletion_requests").upsert(
    {
      user_id: userId,
      status: "processing",
      requested_at: prior?.status ? undefined : nowIso,
      updated_at: nowIso,
      attempt_count: (prior ? 1 : 0) + 1,
      last_error: null,
    },
    { onConflict: "user_id" },
  );
  if (upsertErr) {
    console.error("account-delete upsert:", upsertErr);
    return json({ error: "Deletion failed" }, 500);
  }

  const email = user.email?.trim().toLowerCase();
  if (email) {
    await admin
      .from("newsletter_subscribers")
      .update({
        unsubscribed_at: nowIso,
        email: anonymizedDeletedEmail(userId),
      })
      .eq("email", email);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false);

  if (deleteError) {
    console.error("account-delete auth.admin.deleteUser:", deleteError);
    await admin
      .from("account_deletion_requests")
      .update({
        status: "failed",
        last_error: deleteError.message,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
    return json({ error: "Deletion failed" }, 500);
  }

  await admin
    .from("account_deletion_requests")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  return json({ success: true, status: "completed" });
});