import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { SITEMAP_MAIN_PAGES } from "../_shared/seo/sitemap-main-pages.ts";

const BASE = "https://stocksist.com";
const HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600, s-maxage=3600",
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function urlEntry(loc: string, lastmod?: string, changefreq = "weekly", priority = "0.5"): string {
  return `<url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
}

const STOCK_RESERVED = new Set([
  "compare",
  "lists",
  "analysts",
  "exchanges",
  "industry",
  "top-stocks",
  "corporate-actions",
]);

function isIndexableTickerSymbol(symbol: string): boolean {
  const s = symbol.trim();
  if (!s || s.length > 12) return false;
  if (STOCK_RESERVED.has(s.toLowerCase())) return false;
  return /^[A-Za-z][A-Za-z0-9.-]*$/.test(s);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: HEADERS });
  }

  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "index";

  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!,
  );

  const fnUrl = "https://stocksist.com/sitemap.xml";

  try {
    if (type === "index") {
      const children = ["main", "stocks", "etfs"];
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${children.map((c) => `<sitemap><loc>${esc(fnUrl + "?type=" + c)}</loc></sitemap>`).join("\n")}\n</sitemapindex>`;
      return new Response(body, { headers: HEADERS });
    }

    if (type === "main") {
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${SITEMAP_MAIN_PAGES.map((p) => urlEntry(BASE + p.path, undefined, p.freq, p.pri)).join("\n")}\n</urlset>`;
      return new Response(body, { headers: HEADERS });
    }

    if (type === "stocks") {
      const batchSize = 1000;
      const etfSymbols = new Set<string>();
      let etfFrom = 0;
      while (true) {
        const { data: etfData, error: etfError } = await sb
          .from("etfs")
          .select("symbol")
          .not("symbol", "is", null)
          .range(etfFrom, etfFrom + batchSize - 1);
        if (etfError || !etfData || etfData.length === 0) break;
        for (const row of etfData) {
          if (typeof row.symbol === "string") etfSymbols.add(row.symbol.toUpperCase());
        }
        if (etfData.length < batchSize) break;
        etfFrom += batchSize;
      }

      let stocks: any[] = [];
      let from = 0;
      while (true) {
        const { data, error } = await sb
          .from("stocks")
          .select("symbol, updated_at")
          .not("symbol", "is", null)
          .range(from, from + batchSize - 1);
        if (error || !data || data.length === 0) break;
        stocks = stocks.concat(data);
        if (data.length < batchSize) break;
        from += batchSize;
      }
      const urls = stocks
        .filter((r) => typeof r.symbol === "string" && isIndexableTickerSymbol(r.symbol))
        .filter((r) => !etfSymbols.has(String(r.symbol).toUpperCase()))
        .map((r) =>
          urlEntry(`${BASE}/stocks/${esc(String(r.symbol).toUpperCase())}`, r.updated_at?.substring(0, 10), "daily", "0.7"),
        );
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
      return new Response(body, { headers: HEADERS });
    }

    if (type === "etfs") {
      let etfs: any[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await sb
          .from("etfs")
          .select("symbol, updated_at")
          .not("symbol", "is", null)
          .range(from, from + batchSize - 1);
        if (error || !data || data.length === 0) break;
        etfs = etfs.concat(data);
        if (data.length < batchSize) break;
        from += batchSize;
      }
      const urls = etfs
        .filter((r) => typeof r.symbol === "string" && isIndexableTickerSymbol(r.symbol))
        .map((r) =>
          urlEntry(`${BASE}/etf/${esc(String(r.symbol).toUpperCase())}`, r.updated_at?.substring(0, 10), "weekly", "0.6"),
        );
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
      return new Response(body, { headers: HEADERS });
    }

    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`, { headers: HEADERS });
  } catch (err) {
    console.error("Sitemap error:", err);
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><!-- error generating sitemap --></urlset>`, { status: 500, headers: HEADERS });
  }
});
