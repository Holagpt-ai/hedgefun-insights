import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "supabase/migrations");

function readMigration(name: string): string {
  return readFileSync(resolve(root, name), "utf8");
}

function indexBefore(haystack: string, needle: RegExp, before: RegExp): boolean {
  const needleMatch = needle.exec(haystack);
  const beforeMatch = before.exec(haystack);
  if (!needleMatch || !beforeMatch) return false;
  return needleMatch.index < beforeMatch.index;
}

describe("economic calendar DDL migration order (Lovable safeguard contract)", () => {
  it("economic_events: grants before enable row level security", () => {
    const sql = readMigration("20261126180000_economic_events_calendar.sql");
    expect(indexBefore(sql, /grant select on public\.economic_events/i, /enable row level security/i)).toBe(
      true,
    );
    expect(sql).toMatch(/grant select, insert, update on public\.economic_events to service_role/i);
    expect(sql).toMatch(/revoke delete, truncate on public\.economic_events from service_role/i);
    expect(sql).not.toMatch(/grant all/i);
  });

  it("economic_sync_status: grants before RLS; no embedded singleton INSERT", () => {
    const sql = readMigration("20261126230000_economic_sync_status_v1.sql");
    expect(indexBefore(sql, /grant select on public\.economic_sync_status/i, /enable row level security/i)).toBe(
      true,
    );
    expect(sql).toMatch(/grant select, insert, update on public\.economic_sync_status to service_role/i);
    expect(sql).not.toMatch(/insert into public\.economic_sync_status/i);
  });

  it("corrective grants migration stays narrow (no GRANT ALL)", () => {
    const sql = readMigration("20261126250000_economic_calendar_service_role_grants_v1.sql");
    expect(sql).toMatch(/GRANT SELECT, INSERT, UPDATE ON public\.economic_events TO service_role/i);
    expect(sql).not.toMatch(/GRANT ALL/i);
    expect(sql).not.toMatch(/DISABLE ROW LEVEL SECURITY/i);
  });
});