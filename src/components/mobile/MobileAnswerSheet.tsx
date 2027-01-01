import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { AuthModals } from "@/components/auth/AuthModals";
import { AiAnswerPanel } from "@/components/home/v21/AiAnswerPanel";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";
import { useHomepageAsk } from "@/components/home/v21/useHomepageAsk";
import { HOMEPAGE_AI_DEFAULT_MODEL, homepageModelForPlan } from "@/components/home/v21/homepage-ai-models";
import { MobileSheet } from "./MobileSheet";

/** Shows answers for explicit "Explain" taps. Nothing is requested automatically. */
export function MobileAnswerSheet() {
  const { user, profile } = useAuth();
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const { request, enabled } = useHomepageIntelligence();
  const { question, result, error, loading, ask, close, followUp } = useHomepageAsk({
    model: homepageModelForPlan(HOMEPAGE_AI_DEFAULT_MODEL, user ? profile?.plan : null), lang, enabled,
  });
  const consumed = useRef(0);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);

  useEffect(() => {
    if (!request || consumed.current === request.id) return;
    consumed.current = request.id;
    void ask(request.question, request.context);
  }, [request, ask]);

  return (
    <>
      {question && (
        <MobileSheet open onOpenChange={(open) => !open && close()} title={copy.aiAnswer} closeLabel={copy.close}>
          <AiAnswerPanel question={question} result={result} error={error} loading={loading} onClose={close}
            onSignIn={() => { close(); setAuthMode("login"); }} onFollowUp={followUp}
            gatedMessage={es ? "Las respuestas de IA aún no están disponibles para esta cuenta." : "AI answers aren't available for this account yet."} />
        </MobileSheet>
      )}
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </>
  );
}
