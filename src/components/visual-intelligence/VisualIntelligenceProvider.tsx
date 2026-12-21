import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { isVisualIntelligenceClientEnabled } from "@/config/visual-intelligence.config";
import type { HomepageAnswer, HomepageMessage } from "@/lib/homepage/homepage-intelligence";
import { subscribeVisualIntelligence, type VisualIntelligenceAction } from "@/lib/visual-intelligence/action-bus";
import type { IntelligenceContextEnvelope } from "@/lib/visual-intelligence/envelope";
import {
  fetchVisualIntelligenceStatus,
  requestVisualIntelligenceAnswer,
  type VisualIntelligenceAvailability,
  type VisualIntelligenceErrorCode,
} from "@/lib/visual-intelligence/intelligence-client";
import { VisualIntelligenceAnswerPanel } from "./VisualIntelligenceAnswerPanel";

type AskInput = {
  envelope: IntelligenceContextEnvelope;
  question: string;
};

type VisualIntelligenceContextValue = {
  availability: VisualIntelligenceAvailability;
  enabled: boolean;
  ask: (input: AskInput) => void;
  close: () => void;
  activeQuestion: string | null;
  result: HomepageAnswer | null;
  error: VisualIntelligenceErrorCode | "";
  loading: boolean;
};

const Context = createContext<VisualIntelligenceContextValue | null>(null);

export function VisualIntelligenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const lang = getEffectiveLanguage(language, pathname) as "en" | "es";
  const clientEnabled = isVisualIntelligenceClientEnabled();
  const [availability, setAvailability] = useState<VisualIntelligenceAvailability>(
    user?.id ? "checking" : "signed-out",
  );
  const [question, setQuestion] = useState<string | null>(null);
  const [result, setResult] = useState<HomepageAnswer | null>(null);
  const [error, setError] = useState<VisualIntelligenceErrorCode | "">("");
  const [loading, setLoading] = useState(false);
  const envelopeRef = useRef<IntelligenceContextEnvelope | null>(null);
  const historyRef = useRef<HomepageMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!clientEnabled || !user?.id) {
      setAvailability(user?.id ? "gated" : "signed-out");
      return () => { cancelled = true; };
    }
    setAvailability("checking");
    void fetchVisualIntelligenceStatus(lang).then((next) => {
      if (!cancelled) setAvailability(next);
    });
    return () => { cancelled = true; };
  }, [clientEnabled, user?.id, lang]);

  const runAsk = useCallback(async (input: AskInput, followUp = false) => {
    abortRef.current?.abort();
    if (!clientEnabled) {
      setError("GATED");
      return;
    }
    if (!user?.id) {
      setError("SIGNUP_PROMPT");
      setQuestion(input.question);
      return;
    }
    if (availability !== "enabled") {
      setError("GATED");
      setQuestion(input.question);
      return;
    }
    const abort = new AbortController();
    abortRef.current = abort;
    setQuestion(input.question);
    setResult(null);
    setError("");
    setLoading(true);
    if (!followUp) {
      historyRef.current = [];
      envelopeRef.current = input.envelope;
    }
    const history = followUp ? historyRef.current.slice(-6) : [];
    try {
      const response = await requestVisualIntelligenceAnswer({
        envelope: envelopeRef.current ?? input.envelope,
        question: input.question,
        lang,
        history,
        signal: abort.signal,
      });
      if (abort.signal.aborted) return;
      if (response.ok === false) {
        setError(response.error);
        return;
      }
      setResult(response.answer);
      const userMsg: HomepageMessage = { role: "user", content: input.question };
      const assistantMsg: HomepageMessage = {
        role: "assistant",
        content: response.answer.answer.slice(0, 2000),
      };
      historyRef.current = [...history, userMsg, assistantMsg].slice(-6);
    } catch {
      if (!abort.signal.aborted) setError("UNAVAILABLE");
    } finally {
      if (!abort.signal.aborted) setLoading(false);
    }
  }, [availability, clientEnabled, lang, user?.id]);

  const ask = useCallback((input: AskInput) => {
    void runAsk(input, false);
  }, [runAsk]);

  const close = useCallback(() => {
    abortRef.current?.abort();
    setQuestion(null);
    setResult(null);
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => {
    const onBus = (action: VisualIntelligenceAction) => {
      ask({ envelope: action.envelope, question: action.question });
    };
    return subscribeVisualIntelligence(onBus);
  }, [ask]);

  const value: VisualIntelligenceContextValue = {
    availability,
    enabled: clientEnabled && availability === "enabled",
    ask,
    close,
    activeQuestion: question,
    result,
    error,
    loading,
  };

  return (
    <Context.Provider value={value}>
      {children}
      {question ? (
        <div className="fixed bottom-4 right-4 z-50 w-[min(420px,calc(100vw-2rem))]">
          <VisualIntelligenceAnswerPanel
            question={question}
            result={result}
            error={error}
            loading={loading}
            lang={lang}
            onClose={close}
            onFollowUp={(q) => {
              if (envelopeRef.current) void runAsk({ envelope: envelopeRef.current, question: q }, true);
            }}
          />
        </div>
      ) : null}
    </Context.Provider>
  );
}

export function useVisualIntelligence(): VisualIntelligenceContextValue {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("VisualIntelligenceProvider is required");
  return ctx;
}