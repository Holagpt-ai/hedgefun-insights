const MAX_BULLETS = 5;
const MAX_BULLET_CHARS = 1800;
const MAX_DOCUMENT_BYTES = 400_000;
const MAX_SEC_PRIMARY_BYTES = 4_000_000;

export type FilingDocumentExtract = {
  items: string[];
  bullets: string[];
  excerpt: string;
};

function decodeFilingEntities(value: string): string {
  const named: Readonly<Record<string, string>> = {
    nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">",
    lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…",
  };
  return value.replace(/&(?:amp;)?(#(?:x[0-9a-f]+|[0-9]+)|[a-z]+);/gi, (entity, code: string) => {
    const normalized = code.toLowerCase();
    if (!normalized.startsWith("#")) return named[normalized] ?? entity;
    const hex = normalized.startsWith("#x");
    const point = Number.parseInt(normalized.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
      ? String.fromCodePoint(point)
      : entity;
  });
}

function normalizeFilingSpacing(value: string): string {
  return value.replace(/\s+/g, " ").trim()
    .replace(/[“‘] +/g, (match) => match[0])
    .replace(/ +[”’]/g, (match) => match[match.length - 1])
    .replace(/ +([,;])/g, "$1")
    .replace(/" +([^"]*?\S) +"/g, '"$1"');
}

export function filingPlainText(raw: string): string {
  const withoutScripts = raw.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const withoutTags = withoutScripts.replace(/<[^>]+>/g, " ");
  return normalizeFilingSpacing(decodeFilingEntities(withoutTags));
}

function clip(value: string, max = MAX_BULLET_CHARS): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max - 1).replace(/\s+\S*$/, "").trim() + "…";
}

function sentences(value: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let parentheses = 0;
  for (const boundary of value.matchAll(/[()]|(?<=[.!?…”"])\s+(?=[A-Z“"])/g)) {
    const token = boundary[0];
    if (token === "(") {
      parentheses += 1;
      continue;
    }
    if (token === ")") {
      parentheses = Math.max(0, parentheses - 1);
      continue;
    }
    if (parentheses > 0) continue;
    const end = boundary.index!;
    const part = value.slice(start, end).trim();
    if (!/[.!?][”"]?$/.test(part) || /(?:\b(?:v|vs|no|nos|inc|corp|ltd|co|al|mr|ms|mrs|dr|fla|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)|\b(?:[a-z]\.)+[a-z])\.$/i.test(part)) continue;
    if (part.length >= 40) parts.push(part);
    start = end + token.length;
  }
  const tail = value.slice(start).trim();
  if (tail.length >= 40) parts.push(tail);
  return parts;
}

const ITEM_502_HEADING = /^(Item\s+5\.02\b)[.:\s]+Departure of Directors or Certain Officers;\s*Election of Directors;\s*Appointment of Certain Officers;\s*Compensatory Arrangements of Certain Officers[.:\s]*/i;

function disclosureText(text: string): string {
  const itemAt = text.search(/\bItem\s+\d+\.\d+\b/i);
  if (itemAt >= 0) return text.slice(itemAt);
  const formAt = text.search(/\bFORM\s+(?:8-K|10-[QK]|20-F)(?:\/A)?\b/i);
  if (formAt >= 0) return text.slice(formAt);
  return text;
}

export function extractFilingDocument(raw: string): FilingDocumentExtract {
  const fullText = filingPlainText(raw);
  const text = fullText.slice(0, 80_000);
  const disclosure = disclosureText(text);
  const form = /<TYPE>[ \t]*(10-Q|10-K|20-F)(?:\/A)?\b/i.exec(raw.slice(0, 32_000))?.[1];
  if (form) {
    const period = /\bfor the (?:quarterly period|fiscal year|year) ended\s+([A-Z][a-z]+ \d{1,2},\s+\d{4})\b/i.exec(text)?.[1];
    const concern = /\bmanagement (?:believes|concluded|concludes) (?:that )?there is substantial doubt about the Company[’']s ability to continue as a going concern\b/i.test(fullText);
    if (period) {
      const label = form.toUpperCase() === "10-Q" ? "quarter" : "fiscal year";
      const preview = "Reported results for the " + label + " ended " + period
        + (concern ? " and disclosed substantial doubt about its ability to continue as a going concern." : ".");
      return { items: [], bullets: [preview], excerpt: preview };
    }
  }
  const items = [...disclosure.matchAll(/\bItem\s+(\d+\.\d+)[.:]?\s+([A-Z][^.]{0,80})/g)]
    .map((match) => `Item ${match[1]} ${match[2].trim()}`)
    .filter((item, index, all) => all.indexOf(item) === index)
    .slice(0, 6);

  const intro = /\bIntroductory Note\b\s+([\s\S]+?)(?=\bItem\s+9\.01[.:\s]+Financial Statements and Exhibits\b)/i.exec(text)?.[1];
  const introSentences = intro ? sentences(intro) : [];
  const acquisition = introSentences.find((line) => /\b(?:completed|closed)\b.{0,100}\bacquisition\b/i.test(line));
  const amendment = introSentences.find((line) => /\bAmendment provides the required financial statements and pro forma financial information\b/i.test(line));
  const bullets = new Set([acquisition, amendment].flatMap((line) => line ? [clip(line)] : []));
  const itemStarts = [...disclosure.matchAll(/\bItem\s+\d+\.\d+\b/gi)].map((match) => match.index!);
  const itemBlocks = itemStarts.map((start, index) => disclosure.slice(start, itemStarts[index + 1]));
  for (const block of itemBlocks) {
    const body = block.replace(ITEM_502_HEADING, "");
    for (const sentence of sentences(body)) {
      if (/^(Item\s+\d+\.\d+|Check the appropriate|Indicate by check mark)/i.test(sentence)) continue;
      bullets.add(clip(sentence));
      if (bullets.size >= MAX_BULLETS) break;
    }
    if (bullets.size >= MAX_BULLETS) break;
  }
  if (!bullets.size) {
    for (const sentence of sentences(disclosure.replace(ITEM_502_HEADING, "")).slice(0, 8)) {
      if (/securities and exchange commission|washington, d\.c/i.test(sentence)) continue;
      bullets.add(clip(sentence));
      if (bullets.size >= MAX_BULLETS) break;
    }
  }

  return { items, bullets: [...bullets], excerpt: clip(disclosure.slice(0, 1200), 1200) };
}

export async function fetchOfficialFilingDocument(url: string, userAgent: string): Promise<string | null> {
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
    headers: { "User-Agent": userAgent, Accept: "text/html,text/plain,application/xhtml+xml" },
  });
  if (!response.ok) return null;
  const finalUrl = response.url || url;
  try {
    const host = new URL(finalUrl).hostname.toLowerCase();
    if (host !== "www.sec.gov" && host !== "sec.gov" && !host.endsWith(".sec.gov")) {
      const originalHost = new URL(url).hostname.toLowerCase();
      if (originalHost === "www.sec.gov" || originalHost === "sec.gov") return null;
    }
  } catch {
    return null;
  }
  return readFilingResponse(response, isSecSubmission(finalUrl));
}

function isSecSubmission(url: string): boolean {
  const parsed = new URL(url);
  return /^(?:www\.)?sec\.gov$/i.test(parsed.hostname)
    && /^\/Archives\/edgar\/data\/\d+\/(?:\d{18}\/)?\d{10}-\d{2}-\d{6}\.txt$/i.test(parsed.pathname);
}

/** Return the SEC header and the complete primary filing, omitting embedded exhibits. */
export async function readFilingResponse(response: Response, secSubmission: boolean): Promise<string | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  const limit = secSubmission ? MAX_SEC_PRIMARY_BYTES : MAX_DOCUMENT_BYTES;
  let bytes = 0;
  let document = "";
  let scanned = 0;
  let primaryStart = -1;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        document += decoder.decode();
        return document && bytes <= MAX_DOCUMENT_BYTES ? document : null;
      }
      const remaining = limit - bytes;
      const chunk = value.subarray(0, remaining);
      bytes += chunk.length;
      document += decoder.decode(chunk, { stream: true });
      if (secSubmission) {
        if (primaryStart < 0) {
          const type = /<DOCUMENT>[ \t\r\n]*<TYPE>[ \t]*(?:8-K|10-Q|10-K|20-F)(?:\/A)?(?=[ \t\r\n<])/i;
          const match = type.exec(document.slice(scanned));
          if (match) primaryStart = scanned + match.index;
          else scanned = Math.max(0, document.length - 128);
        }
        if (primaryStart >= 0) {
          const end = document.indexOf("</DOCUMENT>", Math.max(primaryStart, scanned));
          if (end >= 0) {
            const headerEnd = document.indexOf("<DOCUMENT>");
            return document.slice(0, headerEnd) + document.slice(primaryStart, end + "</DOCUMENT>".length);
          }
          scanned = Math.max(primaryStart, document.length - 16);
        }
      }
      if (bytes >= limit || value.length > remaining) return null;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

const easternOffset = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", timeZoneName: "longOffset",
});

export function filingAcceptedAt(document: string): string | null {
  const stamp = /<ACCEPTANCE-DATETIME>[ \t]*(\d{14})(?!\d)/i.exec(document.slice(0, 16_384))?.[1];
  if (!stamp) return null;
  const [, y, m, d, h, min, sec] = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(stamp)!;
  const clock = `${y}-${m}-${d}T${h}:${min}:${sec}`;
  const asUtc = new Date(`${clock}Z`);
  if (!Number.isFinite(asUtc.getTime()) || !asUtc.toISOString().startsWith(clock)) return null;
  const offset = easternOffset.formatToParts(asUtc).find((part) => part.type === "timeZoneName")?.value;
  if (!offset || !/^GMT[+-]\d{2}:\d{2}$/.test(offset)) return null;
  return new Date(clock + offset.slice(3)).toISOString();
}
