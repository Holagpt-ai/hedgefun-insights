import { filingPlainText } from "./filing-document";
import type { FilingLang } from "./filing-copy";
import type { HomepageFiling } from "../homepage/homepage-filing-selection";

const ITEM_TOPICS: Readonly<Record<string, readonly [string, string]>> = {
  "1.01": ["Material agreement", "Acuerdo relevante"],
  "1.02": ["Termination of an agreement", "Terminación de un acuerdo"],
  "2.01": ["Completion of acquisition or disposition", "Cierre de una adquisición o venta"],
  "2.02": ["Operating results and financial condition", "Resultados y situación financiera"],
  "2.03": ["New financial obligation", "Nueva obligación financiera"],
  "2.05": ["Exit or disposal costs", "Costos de cierre o desinversión"],
  "2.06": ["Material impairments", "Deterioro significativo"],
  "3.01": ["Listing or continued-listing notice", "Aviso sobre la cotización"],
  "3.02": ["Unregistered equity sales", "Ventas de acciones no registradas"],
  "3.03": ["Changes to security-holder rights", "Cambios en los derechos de los titulares"],
  "4.01": ["Change in certifying accountant", "Cambio de auditor"],
  "4.02": ["Reliance on prior financial statements", "Fiabilidad de estados financieros anteriores"],
  "5.01": ["Change of control", "Cambio de control"],
  "5.02": ["Director or officer changes or compensation", "Cambios o remuneración de directivos"],
  "5.03": ["Charter, bylaws or fiscal year changes", "Cambios de estatutos o ejercicio fiscal"],
  "5.07": ["Shareholder voting results", "Resultados de la votación de accionistas"],
  "7.01": ["Regulation FD disclosure", "Divulgación conforme a Regulation FD"],
  "8.01": ["Other events", "Otros eventos"],
  "9.01": ["Financial statements or exhibits", "Estados financieros o anexos"],
};

export function filingPreview(filing: HomepageFiling, lang: FilingLang): string | null {
  const description = filingPlainText(filing.description ?? "");
  const form = /\bForm\s+(8-K|10-Q|10-K|20-F)(?:\/A)?\b/i.exec(filing.title)?.[1]?.toUpperCase();
  const generic = /^Form\s+\S+\s+(?:filed with the SEC\.?|[—–-]\s*Items?\s+.*)$/i.test(description);
  if (description && !generic && description.toLowerCase() !== filing.title.trim().toLowerCase()) return description;
  const index = lang === "es" ? 1 : 0;
  if (form === "8-K") {
    const codes = [...new Set(description.match(/\b[1-9]\.\d{2}\b/g) ?? [])];
    const topics = codes.filter((code) => code in ITEM_TOPICS && code !== "9.01");
    return (topics.length ? topics : codes.filter((code) => code in ITEM_TOPICS))
      .map((code) => ITEM_TOPICS[code][index]).slice(0, 2).join(" · ")
      || (lang === "es" ? "Informe de hechos relevantes" : "Current report");
  }
  if (form === "10-Q") return lang === "es" ? "Informe trimestral" : "Quarterly report";
  if (form === "10-K" || form === "20-F") return lang === "es" ? "Informe anual" : "Annual report";
  return null;
}

export function filingPublication(publishedAt: string | null | undefined, lang: FilingLang, now = Date.now()) {
  if (!publishedAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(publishedAt)) return null;
  const instant = new Date(publishedAt);
  const elapsed = now - instant.getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) return null;
  const locale = lang === "es" ? "es-US" : "en-US";
  const clock = new Intl.DateTimeFormat(locale, {
    timeZone: "America/New_York", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).format(instant);
  const easternDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
  const unit = elapsed < 3_600_000 ? "minute" : elapsed < 86_400_000 ? "hour" : "day";
  const length = unit === "minute" ? 60_000 : unit === "hour" ? 3_600_000 : 86_400_000;
  const age = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })
    .format(-Math.floor(elapsed / length), unit);
  return { clock, easternDate, age, iso: instant.toISOString() };
}


/** Keep an officer's stated resignation intent and effective date together on narrow cards. */
export function filingDisclosurePreview(bullets: readonly string[]): string | null {
  // Use the source's named officer, stated intent, and explicit effective date.
  for (const bullet of bullets) {
    const match = /(?:^|\b(?:19|20)\d{2},\s+)([\p{L}][\p{L}.'’ -]{1,60}),\s+Chief Financial Officer\b.{0,140}?\bnotified\b.{0,80}?\b(?:his|her|their) intent to resign\b.{0,100}?\beffective\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4})\b/iu.exec(bullet);
    if (match) return `CFO ${match[1].trim()} plans to resign effective ${match[2]}.`;
  }
  const first = bullets[0];
  if (!first) return null;
  return first.length > 155 ? first.slice(0, 154).replace(/\s+\S*$/, "") + "…" : first;
}
