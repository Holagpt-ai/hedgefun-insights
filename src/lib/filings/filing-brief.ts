import { supabase } from "@/integrations/supabase/client";
import { decodeFilingEntities, normalizeFilingSpacing } from "./filing-document";
import type { FilingLang } from "./filing-copy";

type FilingBrief = {
  bullets: string[];
  items: string[];
  acceptedAt: string | null;
};

class FilingBriefError extends Error {
  constructor(readonly retryable: boolean) {
    super("Filing document unavailable");
  }
}

async function fetchFilingBrief(id: string, language: FilingLang): Promise<FilingBrief> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ action: "filing_brief", id, language }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || typeof body !== "object") {
    throw new FilingBriefError(response.status >= 500 || response.ok);
  }
  const textList = (value: unknown) => Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").map((item) => normalizeFilingSpacing(decodeFilingEntities(item)))
    : [];
  const bullets = [...new Set(textList(body.bullets))];
  const acceptedAt = typeof body.acceptedAt === "string" ? body.acceptedAt : null;
  if ((body.documentAvailable !== true || !bullets.length) && !acceptedAt) throw new FilingBriefError(true);
  return { bullets, items: textList(body.items), acceptedAt };
}

export function filingBriefQuery(id: string, lang: FilingLang) {
  return {
    queryKey: ["public-filing-brief", id, lang],
    queryFn: () => fetchFilingBrief(id, lang),
    staleTime: 15 * 60_000,
    retry: (failureCount: number, error: unknown) => failureCount < 1
      && (!(error instanceof FilingBriefError) || error.retryable),
  };
}
