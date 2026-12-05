import { BRAND } from "@/config/brand";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";

export type NewsletterContentSection =
  | { kind: "headline"; text: string; source?: string }
  | { kind: "movers"; title: string; items: { symbol: string; change_pct: number | null; note?: string }[] }
  | { kind: "calendar"; title: string; items: { label: string; time_et?: string }[] }
  | { kind: "catalyst"; title: string; items: { symbol: string; headline: string; url?: string }[] }
  | { kind: "unavailable"; title: string; reason: string };

export interface NewsletterContentInput {
  tradingSessionIso: string;
  generatedAtIso: string;
  marketSessionLabel: string;
  sections: NewsletterContentSection[];
}

export interface AssembledNewsletterEdition {
  subject: string;
  htmlBody: string;
  textBody: string;
  contentJson: NewsletterContentInput;
}

function stocksistTickerUrl(symbol: string): string {
  const sym = symbol.trim().toUpperCase();
  return `${BRAND.url}/stocks/${encodeURIComponent(sym)}`;
}

export function assembleNewsletterEdition(input: NewsletterContentInput): AssembledNewsletterEdition {
  const sessionDate = input.tradingSessionIso.slice(0, 10);
  const subject = `${BRAND.name} Market Bullets — ${sessionDate}`;

  const htmlParts: string[] = [];
  const textParts: string[] = [];

  htmlParts.push(`<p style="font-size:13px;color:#64748b;margin:0 0 16px;">
    ${input.marketSessionLabel} · Assembled ${input.generatedAtIso} · ${PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}.
    Overnight scanner activity is not available on Stocksist.
  </p>`);
  textParts.push(
    `${input.marketSessionLabel} · Assembled ${input.generatedAtIso} · ${PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}. Overnight scanner activity is not available on Stocksist.`,
  );

  for (const section of input.sections) {
    if (section.kind === "headline") {
      htmlParts.push(
        `<h2 style="font-size:18px;margin:24px 0 8px;">${section.text}</h2>` +
          (section.source
            ? `<p style="font-size:12px;color:#94a3b8;margin:0 0 12px;">Source: ${section.source}</p>`
            : ""),
      );
      textParts.push(section.text, section.source ? `Source: ${section.source}` : "");
      continue;
    }
    if (section.kind === "unavailable") {
      htmlParts.push(
        `<h3 style="font-size:15px;margin:20px 0 6px;">${section.title}</h3>` +
          `<p style="font-size:14px;color:#64748b;margin:0 0 12px;">${section.reason}</p>`,
      );
      textParts.push(`${section.title}: ${section.reason}`);
      continue;
    }
    if (section.kind === "movers") {
      htmlParts.push(`<h3 style="font-size:15px;margin:20px 0 8px;">${section.title}</h3><ul>`);
      textParts.push(section.title);
      for (const item of section.items) {
        const pct =
          item.change_pct == null || !Number.isFinite(item.change_pct)
            ? "—"
            : `${item.change_pct > 0 ? "+" : ""}${item.change_pct.toFixed(2)}%`;
        const href = stocksistTickerUrl(item.symbol);
        htmlParts.push(
          `<li style="margin-bottom:6px;"><a href="${href}" style="color:#1d4ed8;">${item.symbol}</a> ${pct}${
            item.note ? ` — ${item.note}` : ""
          }</li>`,
        );
        textParts.push(`${item.symbol} ${pct}${item.note ? ` — ${item.note}` : ""} (${href})`);
      }
      htmlParts.push("</ul>");
      continue;
    }
    if (section.kind === "calendar") {
      htmlParts.push(`<h3 style="font-size:15px;margin:20px 0 8px;">${section.title}</h3><ul>`);
      textParts.push(section.title);
      for (const item of section.items) {
        const when = item.time_et ? ` (${item.time_et} ET)` : "";
        htmlParts.push(`<li style="margin-bottom:4px;">${item.label}${when}</li>`);
        textParts.push(`${item.label}${when}`);
      }
      htmlParts.push("</ul>");
      continue;
    }
    if (section.kind === "catalyst") {
      htmlParts.push(`<h3 style="font-size:15px;margin:20px 0 8px;">${section.title}</h3><ul>`);
      textParts.push(section.title);
      for (const item of section.items) {
        const href = item.url ?? stocksistTickerUrl(item.symbol);
        htmlParts.push(
          `<li style="margin-bottom:6px;"><a href="${href}" style="color:#1d4ed8;">${item.symbol}</a> — ${item.headline}</li>`,
        );
        textParts.push(`${item.symbol} — ${item.headline} (${href})`);
      }
      htmlParts.push("</ul>");
    }
  }

  const htmlBody = `<!DOCTYPE html><html lang="en"><body style="font-family:Arial,sans-serif;color:#0f172a;max-width:620px;margin:0 auto;padding:24px;">
    <p style="font-size:20px;font-weight:700;">${BRAND.name}<span style="color:#1d4ed8;">.</span> Market Bullets</p>
    ${htmlParts.join("\n")}
    <p style="font-size:12px;color:#94a3b8;margin-top:32px;">Manage your subscription at ${BRAND.url}/newsletter or unsubscribe from any message.</p>
  </body></html>`;

  const textBody = [`${BRAND.name} Market Bullets`, "", ...textParts, "", `Manage: ${BRAND.url}/newsletter`].join(
    "\n",
  );

  return { subject, htmlBody, textBody, contentJson: input };
}

export function buildEditionKey(
  tradingSessionIso: string,
  editionKind = "market-bullets-am",
): string {
  return `${editionKind}:${tradingSessionIso.slice(0, 10)}`;
}