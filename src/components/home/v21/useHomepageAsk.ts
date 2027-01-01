import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { HomepageAnswer, HomepageContext, HomepageMessage } from "@/lib/homepage/homepage-intelligence";
import type { HomepageAiModelId } from "./homepage-ai-models";
import type { HomepageV21Lang } from "@/lib/homepage/homepage-v21-copy";

/** Homepage AI question/answer state, shared by the desktop hero and mobile surfaces. */
export function useHomepageAsk({ model, lang, enabled }: { model: HomepageAiModelId; lang: HomepageV21Lang; enabled: boolean }) {
  const { user } = useAuth();
  const controller = useRef<AbortController | null>(null);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<HomepageAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const historyRef = useRef<HomepageMessage[]>([]);
  const contextRef = useRef<HomepageContext | null>(null);
  useEffect(() => () => { controller.current?.abort(); }, []);

  const close = useCallback(() => {
    controller.current?.abort(); setQuestion(""); setLoading(false);
    historyRef.current = []; contextRef.current = null;
  }, []);

  const ask = useCallback(async (text: string, context: HomepageContext | null = null, followUp = false) => {
    controller.current?.abort();
    const q = text.trim().slice(0, 1500);
    if (!q) return;
    setQuestion(q); setResult(null); setError(""); setLoading(false);
    if (!followUp) { historyRef.current = []; contextRef.current = context; }
    if (!user) { setError("SIGNUP_PROMPT"); return; }
    if (!enabled) { setError("GATED"); return; }
    const abort = new AbortController(); controller.current = abort;
    setLoading(true);
    const history = followUp ? historyRef.current.slice(-6) : [];
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) { if (!abort.signal.aborted) setError("SIGNUP_PROMPT"); return; }
      const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
        method: "POST", signal: abort.signal,
        headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ question: q, history, model, context: followUp ? contextRef.current : context, language: lang }),
      });
      const body = await response.json();
      if (abort.signal.aborted) return;
      if (!response.ok) { setError(typeof body.error === "string" ? body.error : "UNAVAILABLE"); return; }
      if (typeof body.answer !== "string" || !Array.isArray(body.sources) || !Array.isArray(body.followUps) || typeof body.asOf !== "string") {
        setError("UNAVAILABLE"); return;
      }
      const answer = body as HomepageAnswer;
      setResult(answer); contextRef.current = answer.context ?? context;
      historyRef.current = [...history, { role: "user" as const, content: q }, { role: "assistant" as const, content: answer.answer.slice(0, 2000) }].slice(-6);
    } catch { if (!abort.signal.aborted) setError("UNAVAILABLE"); }
    finally { if (!abort.signal.aborted) setLoading(false); }
  }, [user, model, lang, enabled]);

  const followUp = useCallback((q: string) => void ask(q, contextRef.current, true), [ask]);

  return { question, result, error, loading, ask, close, followUp };
}
