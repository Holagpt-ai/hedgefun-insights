export type HomepageContext =
  | { kind: "symbol"; symbol: string }
  | { kind: "news"; id: string }
  | { kind: "filing"; id: string };
export type HomepageMessage = { role: "user" | "assistant"; content: string };
export type HomepageSource = { id: string; title: string; name: string; url: string; publishedAt: string | null };
export type HomepageQuota = { limit: number; remaining: number };
export type HomepageAnswer = {
  answer: string; context: HomepageContext | null; sources: HomepageSource[]; followUps: string[]; asOf: string; tier: "fast" | "standard" | "deep"; quota?: HomepageQuota;
};

export const homepageIntelligenceCopy = {
  en: {
    explain: "Explain", symbolQuestion: "What evidence explains the move in ", newsQuestion: "Summarize this news and its market relevance.",
    filingQuestion: "Summarize this filing and its key disclosed facts.", sources: "Sources", followUps: "Follow-up questions",
    noSources: "No source links are available for this answer.", checked: "Answered", thinking: "Preparing answer…", remaining: "answers remaining today",
    signup: "Sign in to use homepage AI.", rate: "Request limit reached. Try again later.",
    filingTitle: "Filings & Announcements", filingEmpty: "No matching public filings or announcements in this window.",
    filingError: "Public filings are temporarily unavailable.", filingCoverage: "SEC refresh is paused. Recent filings may be missing.",
    filingWindow: "Past 7 days", filingPartial: "The public result may be incomplete.", loading: "Loading…",
    why: "Why is ", moving: " moving today?",
  },
  es: {
    explain: "Explicar", symbolQuestion: "¿Qué datos explican el movimiento de ", newsQuestion: "Resume esta noticia y su relevancia para el mercado.",
    filingQuestion: "Resume este informe y los hechos divulgados.", sources: "Fuentes", followUps: "Preguntas de seguimiento",
    noSources: "Esta respuesta no tiene enlaces de fuentes disponibles.", checked: "Respondido", thinking: "Preparando respuesta…", remaining: "respuestas disponibles hoy",
    signup: "Inicia sesión para usar la IA de inicio.", rate: "Límite de solicitudes alcanzado. Inténtalo más tarde.",
    filingTitle: "Informes y anuncios", filingEmpty: "No hay informes ni anuncios coincidentes en este periodo.",
    filingError: "Los informes públicos no están disponibles temporalmente.", filingCoverage: "La actualización de la SEC está pausada. Pueden faltar informes recientes.",
    filingWindow: "Últimos 7 días", filingPartial: "El resultado público puede estar incompleto.", loading: "Cargando…",
    why: "¿Por qué se mueve ", moving: " hoy?",
  },
} as const;

export function homepageQuestion(context: HomepageContext, lang: "en" | "es"): string {
  const copy = homepageIntelligenceCopy[lang];
  if (context.kind === "symbol") return lang === "es"
    ? copy.why + context.symbol + copy.moving
    : copy.symbolQuestion + context.symbol + "?";
  return context.kind === "news" ? copy.newsQuestion : copy.filingQuestion;
}

export function safeHomepageSourceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port ? u.href : null;
  } catch { return null; }
}
