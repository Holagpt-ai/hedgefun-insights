import type { PreviewAuthStorage } from "@/integrations/supabase/previewAuthStorage";
import { brokeredPreviewStorage } from "@/integrations/supabase/previewAuthStorage";
import { getSharedBrowserStorage } from "@/lib/storage/safeBrowserStorage";

function safePersistentAuthStorage(): PreviewAuthStorage {
  const storage = getSharedBrowserStorage();
  return {
    getItem: (key) => storage.getItem(key),
    setItem: (key, value) => {
      storage.setItem(key, value);
    },
    removeItem: (key) => {
      storage.removeItem(key);
    },
  };
}

/**
 * Supabase auth persistence: Lovable preview broker when framed on a preview host;
 * otherwise resilient local storage (in-memory fallback when blocked).
 * When storage is blocked, sign-in may work for the current tab but session persistence across reloads is not guaranteed.
 */
export function resolveSupabaseAuthStorage(): PreviewAuthStorage | undefined {
  if (typeof window === "undefined") return undefined;
  return brokeredPreviewStorage() ?? safePersistentAuthStorage();
}