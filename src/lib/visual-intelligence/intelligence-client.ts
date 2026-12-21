import type { HomepageAnswer, HomepageContext, HomepageMessage } from "@/lib/homepage/homepage-intelligence";
import { supabase } from "@/integrations/supabase/client";
import type { IntelligenceContextEnvelope } from "./envelope";
import {
  buildHomepageQuestion,
  mapEnvelopeToHomepageContext,
  resolveHomepageModelTier,
} from "./homepage-bridge";

export type VisualIntelligenceAvailability = "signed-out" | "checking" | "enabled" | "gated";

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/homepage-intelligence`;

async function bearerHeaders(): Promise<HeadersInit | null> {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session?.access_token) return null;
  return {
    "Content-Type": "application/json",
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${session.access_token}`,
  };
}

export async function fetchVisualIntelligenceStatus(lang: "en" | "es"): Promise<VisualIntelligenceAvailability> {
  const headers = await bearerHeaders();
  if (!headers) return "signed-out";
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        action: "status",
        question: "Visual intelligence availability",
        history: [],
        model: "fast",
        context: null,
        language: lang,
      }),
    });
    const body = await response.json();
    return response.ok && body?.enabled === true ? "enabled" : "gated";
  } catch {
    return "gated";
  }
}

export type VisualIntelligenceErrorCode =
  | "SIGNUP_PROMPT"
  | "GATED"
  | "DAILY_LIMIT_REACHED"
  | "RATE_LIMITED"
  | "UNAVAILABLE";

export async function requestVisualIntelligenceAnswer(input: {
  envelope: IntelligenceContextEnvelope;
  question: string;
  lang: "en" | "es";
  history?: HomepageMessage[];
  signal?: AbortSignal;
}): Promise<{ ok: true; answer: HomepageAnswer } | { ok: false; error: VisualIntelligenceErrorCode }> {
  const headers = await bearerHeaders();
  if (!headers) return { ok: false, error: "SIGNUP_PROMPT" };

  const context = mapEnvelopeToHomepageContext(input.envelope);
  const question = buildHomepageQuestion(input.envelope, input.question);
  const response = await fetch(ENDPOINT, {
    method: "POST",
    signal: input.signal,
    headers,
    body: JSON.stringify({
      question,
      history: input.history?.slice(-6) ?? [],
      model: resolveHomepageModelTier(input.envelope),
      context,
      language: input.lang,
    }),
  });
  const body = await response.json();
  if (!response.ok) {
    const code = typeof body.error === "string" ? body.error : "UNAVAILABLE";
    if (code === "DAILY_LIMIT_REACHED" || code === "RATE_LIMITED") {
      return { ok: false, error: code };
    }
    if (response.status === 401 || response.status === 403) return { ok: false, error: "SIGNUP_PROMPT" };
    if (code === "AI_DISABLED" || code === "NOT_ALLOWLISTED") return { ok: false, error: "GATED" };
    return { ok: false, error: "UNAVAILABLE" };
  }
  if (typeof body.answer !== "string" || !Array.isArray(body.sources) || !Array.isArray(body.followUps)) {
    return { ok: false, error: "UNAVAILABLE" };
  }
  return { ok: true, answer: body as HomepageAnswer };
}