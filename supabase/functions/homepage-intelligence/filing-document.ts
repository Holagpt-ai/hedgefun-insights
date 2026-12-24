const MAX_BULLETS = 3;
const MAX_BULLET_CHARS = 280;
const MAX_DOCUMENT_BYTES = 400_000;

export type FilingDocumentExtract = {
  items: string[];
  bullets: string[];
  excerpt: string;
};

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

export function filingPlainText(raw: string): string {
  const withoutScripts = raw.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const withoutTags = withoutScripts.replace(/<[^>]+>/g, " ");
  return decodeEntities(withoutTags).replace(/\s+/g, " ").trim();
}

function clip(value: string, max = MAX_BULLET_CHARS): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max - 1).replace(/\s+\S*$/, "").trim() + "…";
}

function sentences(value: string): string[] {
  return value
    .split(/(?<=[.!?])\s+(?=[A-Z“"])/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 40);
}

function disclosureText(text: string): string {
  const itemAt = text.search(/\bItem\s+\d+\.\d+\b/i);
  if (itemAt >= 0) return text.slice(itemAt);
  const formAt = text.search(/\bFORM\s+(?:8-K|10-[QK]|20-F)(?:\/A)?\b/i);
  if (formAt >= 0) return text.slice(formAt);
  return text;
}

export function extractFilingDocument(raw: string): FilingDocumentExtract {
  const text = filingPlainText(raw).slice(0, 80_000);
  const disclosure = disclosureText(text);
  const items = [...disclosure.matchAll(/\bItem\s+(\d+\.\d+)\s+([A-Z][^.]{0,80})/g)]
    .map((match) => `Item ${match[1]} ${match[2].trim()}`)
    .filter((item, index, all) => all.indexOf(item) === index)
    .slice(0, 6);

  const bullets: string[] = [];
  const itemBlocks = [...disclosure.matchAll(/\bItem\s+\d+\.\d+\b[\s\S]{0,1200}/g)].map((match) => match[0]);
  for (const block of itemBlocks) {
    for (const sentence of sentences(block)) {
      if (/^(Item\s+\d+\.\d+|Check the appropriate|Indicate by check mark)/i.test(sentence)) continue;
      bullets.push(clip(sentence));
      if (bullets.length >= MAX_BULLETS) break;
    }
    if (bullets.length >= MAX_BULLETS) break;
  }
  if (!bullets.length) {
    for (const sentence of sentences(disclosure).slice(0, 8)) {
      if (/securities and exchange commission|washington, d\.c/i.test(sentence)) continue;
      bullets.push(clip(sentence));
      if (bullets.length >= MAX_BULLETS) break;
    }
  }

  return { items, bullets, excerpt: clip(disclosure.slice(0, 1200), 1200) };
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
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (!buffer.byteLength || buffer.byteLength > MAX_DOCUMENT_BYTES) return null;
  return new TextDecoder("utf-8", { fatal: false }).decode(buffer);
}
