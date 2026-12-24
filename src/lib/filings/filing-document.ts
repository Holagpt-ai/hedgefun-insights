const MAX_BULLETS = 5;
const MAX_BULLET_CHARS = 1800;

export type FilingDocumentExtract = {
  items: string[];
  bullets: string[];
  excerpt: string;
};

export function decodeFilingEntities(value: string): string {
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

export function normalizeFilingSpacing(value: string): string {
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

/** Grounded bullets from the filing text. Empty when the document has no usable disclosure. */
export function extractFilingDocument(raw: string): FilingDocumentExtract {
  const text = filingPlainText(raw).slice(0, 80_000);
  const disclosure = disclosureText(text);
  const items = [...disclosure.matchAll(/\bItem\s+(\d+\.\d+)[.:]?\s+([A-Z][^.]{0,80})/g)]
    .map((match) => `Item ${match[1]} ${match[2].trim()}`)
    .filter((item, index, all) => all.indexOf(item) === index)
    .slice(0, 6);

  const bullets: string[] = [];
  const itemStarts = [...disclosure.matchAll(/\bItem\s+\d+\.\d+\b/gi)].map((match) => match.index!);
  const itemBlocks = itemStarts.map((start, index) => disclosure.slice(start, itemStarts[index + 1]));
  for (const block of itemBlocks) {
    const body = block.replace(ITEM_502_HEADING, "");
    for (const sentence of sentences(body)) {
      if (/^(Item\s+\d+\.\d+|Check the appropriate|Indicate by check mark)/i.test(sentence)) continue;
      bullets.push(clip(sentence));
      if (bullets.length >= MAX_BULLETS) break;
    }
    if (bullets.length >= MAX_BULLETS) break;
  }
  if (!bullets.length) {
    for (const sentence of sentences(disclosure.replace(ITEM_502_HEADING, "")).slice(0, 8)) {
      if (/securities and exchange commission|washington, d\.c/i.test(sentence)) continue;
      bullets.push(clip(sentence));
      if (bullets.length >= MAX_BULLETS) break;
    }
  }

  return {
    items,
    bullets,
    excerpt: clip(disclosure.slice(0, 1200), 1200),
  };
}
