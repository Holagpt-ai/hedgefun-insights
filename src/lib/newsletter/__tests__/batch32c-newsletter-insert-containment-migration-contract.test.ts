import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION =
  "20261208163000_batch32c_newsletter_subscribers_insert_containment_v1.sql";

describe("batch 3.2c newsletter_subscribers INSERT containment migration", () => {
  const sql = readFileSync(
    resolve(process.cwd(), "supabase/migrations", MIGRATION),
    "utf8",
  );

  it("drops anonymous insert policy and revokes visitor INSERT only", () => {
    expect(sql).toMatch(
      /DROP POLICY IF EXISTS "Allow anonymous insert"\s+ON public\.newsletter_subscribers/i,
    );
    expect(sql).toMatch(
      /REVOKE INSERT ON TABLE public\.newsletter_subscribers\s+FROM PUBLIC, anon, authenticated/i,
    );
    expect(sql).toMatch(
      /GRANT INSERT, UPDATE, SELECT, DELETE ON TABLE public\.newsletter_subscribers TO service_role/i,
    );
    expect(sql).not.toMatch(/affiliate_applications/i);
    expect(sql).not.toMatch(/contact_submissions/i);
  });
});