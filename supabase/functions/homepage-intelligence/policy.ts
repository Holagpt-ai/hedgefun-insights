// Pure, server-side policy. No client-provided plan or source URL is trusted.
export const HOMEPAGE_MARKET_SYMBOLS = ["SPY", "QQQ", "DIA", "IWM", "VIXY"] as const;
export type HomepageTier = "fast" | "standard" | "deep";
export type HomepageContext =
  | { kind: "symbol"; symbol: string }
  | { kind: "news"; id: string }
  | { kind: "filing"; id: string };
export type HistoryMessage = { role: "user" | "assistant"; content: string };
export type HomepageRequest = {
  question: string;
  history: HistoryMessage[];
  model: HomepageTier;
  context: HomepageContext | null;
};

export function isHomepageStatusRequest(raw: unknown): boolean {
  return !!raw && typeof raw === "object" && !Array.isArray(raw) &&
    (raw as Record<string, unknown>).action === "status";
}

export function parseHomepageRequest(raw: unknown): HomepageRequest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.question !== "string" || !r.question.trim() || r.question.length > 1500) return null;
  if (r.model !== undefined && !["fast", "standard", "deep"].includes(String(r.model))) return null;
  if (r.history !== undefined && (!Array.isArray(r.history) || r.history.length > 6)) return null;
  const history: HistoryMessage[] = [];
  for (const item of (r.history ?? []) as unknown[]) {
    if (!item || typeof item !== "object") return null;
    const m = item as Record<string, unknown>;
    if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" ||
      !m.content.trim() || m.content.length > 2000) return null;
    if (m.role !== (history.length % 2 === 0 ? "user" : "assistant")) return null;
    history.push({ role: m.role, content: m.content });
  }
  if (history.length % 2 !== 0) return null;
  let context: HomepageContext | null = null;
  if (r.context != null) {
    if (typeof r.context !== "object" || Array.isArray(r.context)) return null;
    const c = r.context as Record<string, unknown>;
    if (c.kind === "symbol" && typeof c.symbol === "string" && /^[A-Z][A-Z0-9.-]{0,9}$/.test(c.symbol)) {
      context = { kind: "symbol", symbol: c.symbol };
    } else if ((c.kind === "news" || c.kind === "filing") && typeof c.id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.id)) {
      context = { kind: c.kind, id: c.id };
    } else return null;
  }
  return { question: r.question.trim(), history, model: (r.model ?? "fast") as HomepageTier, context };
}

export function allowedHomepageTier(tier: HomepageTier, plan: string): HomepageTier {
  if (tier === "deep" && (plan === "unlimited" || plan === "admin")) return "deep";
  if (tier !== "fast" && ["pro", "unlimited", "admin"].includes(plan)) return "standard";
  return "fast";
}

export function safeSourceUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    return u.href;
  } catch { return null; }
}

export function isSecArchive(raw: unknown): boolean {
  const safe = safeSourceUrl(raw);
  if (!safe) return false;
  const u = new URL(safe);
  if (u.hostname !== "www.sec.gov" && u.hostname !== "sec.gov") return false;
  return /^\/Archives\/edgar\/data\/\d+\/(?:\d{18}|\d{10}-\d{2}-\d{6})(?:\.txt)?(?:\/|$)/i.test(u.pathname);
}

export function secArchiveAccessionDigits(raw: unknown): string | null {
  const safe = safeSourceUrl(raw);
  if (!safe || !isSecArchive(safe)) return null;
  const token = new URL(safe).pathname.split("/").filter(Boolean)[4] ?? "";
  if (/^\d{18}$/.test(token)) return token;
  const dashed = /^(\d{10}-\d{2}-\d{6})(?:\.txt)?$/i.exec(token);
  return dashed ? dashed[1].replace(/-/g, "") : null;
}

export function isFilingBriefRequest(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const r = raw as Record<string, unknown>;
  return r.action === "filing_brief" && typeof r.id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.id);
}

export function homepageFollowUps(context: HomepageContext | null, language: "en" | "es", question = "", hasSources = false): string[] {
  if (context?.kind === "symbol" && /earnings|revenue|results|resultados|ingresos|beneficios/i.test(question)) {
    return language === "es"
      ? ["¿Qué cifras de " + context.symbol + " están documentadas?", "¿Qué falta por confirmar en el próximo informe?"]
      : ["Which " + context.symbol + " figures are documented?", "What remains unconfirmed in the next report?"];
  }
  if (!hasSources && question && context?.kind === "symbol") return language === "es"
    ? ["¿Qué datos faltan para evaluar " + context.symbol + "?", "¿Qué riesgos debería revisar?"]
    : ["What data is missing to evaluate " + context.symbol + "?", "What risks should I review?"];
  if (context?.kind === "symbol") {
    const s = context.symbol;
    return language === "es"
      ? ["¿Qué datos respaldan el movimiento de " + s + "?", "¿Qué riesgos conviene revisar en " + s + "?"]
      : ["What evidence supports the move in " + s + "?", "What risks should I review for " + s + "?"];
  }
  if (context?.kind === "news" || context?.kind === "filing") return language === "es"
    ? ["¿Qué hechos están confirmados?", "¿Qué información falta para evaluar esto?"]
    : ["Which facts are confirmed?", "What information is missing to evaluate this?"];
  return language === "es"
    ? ["¿Qué fuentes respaldan esta respuesta?", "¿Qué datos adicionales debería revisar?"]
    : ["Which sources support this answer?", "What additional data should I review?"];
}

// Both the master gate and an explicit rollout mode are required by the handler.
// A malformed or empty pilot list never grants access.
export function homepageRolloutAllowsUser(mode: string | undefined, pilotIds: string | undefined, userId: string): boolean {
  if (mode === "public") return true;
  if (mode !== "pilot" || !pilotIds || pilotIds.length > 8192) return false;
  const ids = pilotIds.split(",").map((id) => id.trim().toLowerCase());
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  return ids.length <= 100 && ids.every((id) => uuid.test(id)) &&
    uuid.test(userId.toLowerCase()) && ids.includes(userId.toLowerCase());
}
