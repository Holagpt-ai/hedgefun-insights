import { supabase } from "@/integrations/supabase/client";
import { etTodayParts } from "@/lib/homepage/calendar-month";
import { selectHomepageFilings, type FilingRow } from "./homepage-filing-selection";

export async function fetchHomepageFilings() {
  const today = etTodayParts().iso;
  const start = new Date(today + "T12:00:00Z");
  start.setUTCDate(start.getUTCDate() - 6);
  const from = start.toISOString().slice(0, 10);
  const rows: FilingRow[] = [];
  let hasMore = false;
  // The public RPC is bounded. Flag truncation instead of claiming complete coverage.
  const client = supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) =>
    Promise<{ data: { rows?: FilingRow[]; has_more?: boolean } | null; error: unknown }> };
  for (let page = 0; page < 3; page++) {
    const { data, error } = await client.rpc("public_catalyst_calendar_range_v1",
      { p_from: from, p_to: today, p_limit: 500, p_offset: page * 500 });
    if (error) throw error;
    rows.push(...(Array.isArray(data?.rows) ? data.rows : []));
    hasMore = data?.has_more === true;
    if (!hasMore) break;
  }
  return { rows: selectHomepageFilings(rows), partial: hasMore, date: today };
}
