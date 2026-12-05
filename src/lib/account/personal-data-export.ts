import { supabase } from "@/integrations/supabase/client";

export type PersonalDataExportOutcome =
  | { kind: "ok"; bundle: Record<string, unknown>; exported_at: string }
  | { kind: "unauthorized" }
  | { kind: "error"; message: string };

export async function fetchPersonalDataExport(): Promise<PersonalDataExportOutcome> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) return { kind: "unauthorized" };

  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-export`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  });

  if (res.status === 401) return { kind: "unauthorized" };
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    return {
      kind: "error",
      message: typeof json.error === "string" ? json.error : "Export failed.",
    };
  }
  return {
    kind: "ok",
    bundle: (json.bundle as Record<string, unknown>) ?? {},
    exported_at: typeof json.exported_at === "string" ? json.exported_at : new Date().toISOString(),
  };
}

export function downloadPersonalDataJson(bundle: Record<string, unknown>, exportedAt: string) {
  const blob = new Blob([JSON.stringify({ exported_at: exportedAt, bundle }, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `stocksist-personal-data-${exportedAt.slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}