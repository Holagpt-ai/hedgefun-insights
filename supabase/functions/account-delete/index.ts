import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  anonymizedDeletedEmail,
  isRecentAuth,
  isValidDeletionConfirmation,
} from "../_shared/account/deletion-policy.ts";
import {
  canReclaimDeletionProcessing,
  subjectFingerprint,
} from "../_shared/account/deletion-process.ts";
import { resolveSupabaseUserAuthConfig } from "../_shared/supabase/user-auth-config.ts";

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

async function anonymizeNewsletterSubscription(
  admin: ReturnType<typeof createClient>,
  userId: string,
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("newsletter_subscribers")
    .update({
      unsubscribed_at: nowIso,
      email: anonymizedDeletedEmail(userId),
    })
    .eq("email", email);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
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

  const userAuth = resolveSupabaseUserAuthConfig(Deno.env);
  if (!userAuth.ok) {
    console.error(JSON.stringify({ event: "account_delete_config_error", error: userAuth.error }));
    return json({ error: "Service configuration error" }, 503);
  }

  const userClient = createClient(
    userAuth.url,
    userAuth.anonKey,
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
  if (!isRecentAuth(user.last_sign_in_at ?? undefined)) {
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

  const fingerprint = await subjectFingerprint(userId);
  const nowIso = new Date().toISOString();

  const { data: existing } = await admin
    .from("account_deletion_requests")
    .select("id, user_id, subject_fingerprint, status, processing_started_at, attempt_count")
    .or(`user_id.eq.${userId},subject_fingerprint.eq.${fingerprint}`)
    .maybeSingle();

  if (existing?.status === "completed") {
    return json({ success: true, status: "already_completed" });
  }

  if (existing?.status === "processing" && !canReclaimDeletionProcessing(existing)) {
    return json({ message: "Deletion already in progress." }, 202);
  }

  const requestId = existing?.id;
  if (requestId) {
    const { data: claimed, error: claimErr } = await admin
      .from("account_deletion_requests")
      .update({
        user_id: userId,
        status: "processing",
        processing_started_at: nowIso,
        updated_at: nowIso,
        attempt_count: (existing.attempt_count ?? 0) + 1,
        last_error: null,
      })
      .eq("id", requestId)
      .in("status", ["pending", "failed", "processing"])
      .select("id")
      .maybeSingle();
    if (claimErr || !claimed) {
      return json({ message: "Deletion already in progress." }, 202);
    }
  } else {
    const { data: inserted, error: insertErr } = await admin
      .from("account_deletion_requests")
      .insert({
        user_id: userId,
        subject_fingerprint: fingerprint,
        status: "processing",
        requested_at: nowIso,
        processing_started_at: nowIso,
        attempt_count: 1,
        updated_at: nowIso,
      })
      .select("id")
      .maybeSingle();
    if (insertErr || !inserted) {
      console.error("account-delete insert:", insertErr);
      return json({ error: "Deletion failed" }, 500);
    }
  }

  const { data: communityWithdrawAll, error: communityWithdrawAllErr } = await admin.rpc(
    "community_waitlist_withdraw_all_for_user_v1",
    { p_user_id: userId },
  );
  if (communityWithdrawAllErr || !(communityWithdrawAll as { ok?: boolean } | null)?.ok) {
    await admin
      .from("account_deletion_requests")
      .update({
        status: "failed",
        last_error: `community_waitlist_cleanup:${communityWithdrawAllErr?.message ?? "withdraw_failed"}`,
        updated_at: new Date().toISOString(),
      })
      .eq("subject_fingerprint", fingerprint);
    return json({ error: "Deletion failed during mandatory cleanup" }, 500);
  }

  const email = user.email?.trim().toLowerCase();
  if (email) {
    const newsletter = await anonymizeNewsletterSubscription(admin, userId, email);
    if (!newsletter.ok) {
      await admin
        .from("account_deletion_requests")
        .update({
          status: "failed",
          last_error: `newsletter_cleanup:${newsletter.error}`,
          updated_at: new Date().toISOString(),
        })
        .eq("subject_fingerprint", fingerprint);
      return json({ error: "Deletion failed during mandatory cleanup" }, 500);
    }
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
      .eq("subject_fingerprint", fingerprint);
    return json({ error: "Deletion failed" }, 500);
  }

  const { error: completeErr } = await admin
    .from("account_deletion_requests")
    .update({
      user_id: null,
      status: "completed",
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("subject_fingerprint", fingerprint);

  if (completeErr) {
    console.error("account-delete completion record:", completeErr);
    return json({
      success: true,
      status: "completed",
      warning: "account_removed_completion_record_partial",
    });
  }

  return json({ success: true, status: "completed" });
});