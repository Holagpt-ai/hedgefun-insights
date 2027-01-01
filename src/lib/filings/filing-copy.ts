export const FILING_QUERY = {
  event: "filing",
  date: "filingDate",
} as const;

export type FilingLang = "en" | "es";

export const filingCopy = {
  en: {
    title: "Filings & Announcements",
    window: "Past 7 days",
    loading: "Loading…",
    empty: "No matching public filings or announcements in this window.",
    error: "Public filings are temporarily unavailable.",
    partial: "The public result may be incomplete.",
    paused: "SEC recurring refresh is paused.",
    current: "SEC recurring refresh is current.",
    unverified: "SEC coverage status could not be verified.",
    through: "Public filings through",
    latestUnknown: "Latest public filing date is unavailable.",
    excerptUnavailable: "Disclosure excerpt unavailable. Open the filing for the original source.",
    detail: "Filing detail",
    takeaways: "Key takeaways",
    reviewedExcerpt: "Verified excerpt from the original SEC filing.",
    moreDisclosures: "More from the disclosure",
    sourceOnly: "The filing document is unavailable. Showing the public source record only.",
    originalSource: "Original source",
    suggested: "Suggested questions",
    ask: "Ask Stocksist",
    asking: "Preparing answer…",
    sources: "Sources",
    noSources: "No source links are available for this answer.",
    signIn: "Sign in to ask Stocksist about this filing.",
    gated: "Homepage AI is disabled pending approved server-side protection.",
    rate: "Request limit reached. Try again later.",
    gatedPublic: "AI answers aren't available for this account yet.",
    unavailable: "Stocksist AI is temporarily unavailable.",
    close: "Close",
    reverseSplit: "Reverse stock split",
    delayedPrice: "delayed price",
    filingKind: "SEC filing",
    announcementKind: "Announcement",
    openDetail: "Open filing detail",
  },
  es: {
    title: "Informes y anuncios",
    window: "Últimos 7 días",
    loading: "Cargando…",
    empty: "No hay informes ni anuncios coincidentes en este periodo.",
    error: "Los informes públicos no están disponibles temporalmente.",
    partial: "El resultado público puede estar incompleto.",
    paused: "La actualización periódica de la SEC está pausada.",
    current: "La actualización periódica de la SEC está al día.",
    unverified: "No se pudo verificar el estado de cobertura de la SEC.",
    through: "Informes públicos hasta",
    latestUnknown: "La fecha del último informe público no está disponible.",
    excerptUnavailable: "Extracto no disponible. Abre el informe para consultar la fuente original.",
    detail: "Detalle del informe",
    takeaways: "Puntos clave",
    reviewedExcerpt: "Extracto verificado del informe original de la SEC.",
    moreDisclosures: "Más detalles del informe",
    sourceOnly: "El documento del informe no está disponible. Solo se muestra el registro público de la fuente.",
    originalSource: "Fuente original",
    suggested: "Preguntas sugeridas",
    ask: "Preguntar a Stocksist",
    asking: "Preparando respuesta…",
    sources: "Fuentes",
    noSources: "Esta respuesta no tiene enlaces de fuentes disponibles.",
    signIn: "Inicia sesión para preguntar a Stocksist sobre este informe.",
    gated: "La IA de inicio está desactivada hasta contar con protección aprobada en el servidor.",
    rate: "Límite de solicitudes alcanzado. Inténtalo más tarde.",
    gatedPublic: "Las respuestas de IA aún no están disponibles para esta cuenta.",
    unavailable: "Stocksist AI no está disponible temporalmente.",
    close: "Cerrar",
    reverseSplit: "Contrasplit de acciones",
    delayedPrice: "precio diferido",
    filingKind: "Informe SEC",
    announcementKind: "Anuncio",
    openDetail: "Abrir detalle del informe",
  },
} as const;

export type FilingCoverageStatus = {
  verified: boolean;
  ingestionPaused: boolean | null;
  latestFilingDate: string | null;
};

export function filingFreshnessCopy(status: FilingCoverageStatus, lang: FilingLang): string {
  const copy = filingCopy[lang];
  const coverage = !status.verified
    ? copy.unverified
    : status.ingestionPaused
      ? copy.paused
      : copy.current;
  const through = status.latestFilingDate ? `${copy.through} ${status.latestFilingDate}.` : copy.latestUnknown;
  return `${coverage} ${through}`;
}

export function filingFormLabel(title: string): string | null {
  const match = /\bForm\s+([0-9A-Z/-]+)\b/i.exec(title);
  return match ? match[1].toUpperCase() : null;
}

export function suggestedFilingQuestions(input: {
  symbol: string;
  title: string;
  kind: "filing" | "announcement";
  items?: readonly string[];
  lang: FilingLang;
}): string[] {
  const form = filingFormLabel(input.title);
  const item = input.items?.find((value) => /Item\s+\d+\.\d+/i.test(value));
  if (input.lang === "es") {
    if (input.kind === "announcement") {
      return [
        `¿Qué anunció ${input.symbol} y cuál es la fuente original?`,
        `¿Qué hechos de este anuncio están confirmados para ${input.symbol}?`,
        `¿Qué falta por confirmar en el anuncio de ${input.symbol}?`,
      ];
    }
    return [
      form ? `¿Qué divulga el Form ${form} de ${input.symbol}?` : `¿Qué divulga este informe de ${input.symbol}?`,
      item ? `¿Qué dice ${item} en el informe de ${input.symbol}?` : `¿Qué hechos materiales informa ${input.symbol} en este documento?`,
      `¿Qué debo verificar en la fuente original de ${input.symbol}?`,
    ];
  }
  if (input.kind === "announcement") {
    return [
      `What did ${input.symbol} announce, and what is the original source?`,
      `Which facts in this ${input.symbol} announcement are confirmed?`,
      `What remains unconfirmed in the ${input.symbol} announcement?`,
    ];
  }
  return [
    form ? `What does ${input.symbol}'s Form ${form} disclose?` : `What does this ${input.symbol} filing disclose?`,
    item ? `What does ${item} say in the ${input.symbol} filing?` : `Which material facts does ${input.symbol} report in this document?`,
    `What should I verify in the original ${input.symbol} source?`,
  ];
}
