import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_DELETION_CONFIRM_PHRASE } from "@/lib/account/deletion-policy";

export type AccountDeletionOutcome =
  | { kind: "completed" }
  | { kind: "pending"; message: string }
  | { kind: "reauth_required"; message: string }
  | { kind: "invalid_confirmation" }
  | { kind: "unauthorized" }
  | { kind: "error"; message: string };

export async function requestAccountDeletion(input: {
  confirmation: string;
  password?: string;
}): Promise<AccountDeletionOutcome> {
  if (input.confirmation.trim() !== ACCOUNT_DELETION_CONFIRM_PHRASE) {
    return { kind: "invalid_confirmation" };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return { kind: "unauthorized" };
  }

  const email = session.user.email;
  if (input.password && email) {
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (reauthError) {
      return { kind: "reauth_required", message: "Password confirmation failed." };
    }
    const refreshed = await supabase.auth.getSession();
    if (!refreshed.data.session?.access_token) {
      return { kind: "unauthorized" };
    }
  }

  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token) return { kind: "unauthorized" };

  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-delete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({ confirmation: ACCOUNT_DELETION_CONFIRM_PHRASE }),
  });

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (res.status === 401) return { kind: "unauthorized" };
  if (res.status === 403 && json?.code === "reauth_required") {
    return {
      kind: "reauth_required",
      message: typeof json.message === "string" ? json.message : "Sign in again to continue.",
    };
  }
  if (res.status === 202) {
    return {
      kind: "pending",
      message: typeof json.message === "string" ? json.message : "Deletion is already in progress.",
    };
  }
  if (!res.ok) {
    return {
      kind: "error",
      message: typeof json.error === "string" ? json.error : "Account deletion failed.",
    };
  }

  await supabase.auth.signOut();
  return { kind: "completed" };
}