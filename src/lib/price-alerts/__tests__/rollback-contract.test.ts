import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("R10 rollback contract", () => {
  it("fail-closed evaluator does not reference Supabase or mutate alerts", () => {
    const path = join(
      process.cwd(),
      "supabase/functions/evaluate-user-price-alerts-failclosed/index.ts",
    );
    const source = readFileSync(path, "utf8");
    expect(source).not.toMatch(/supabase|createClient|apply_user_price_alert/i);
    expect(source).toContain("evaluation_unavailable");
    expect(source).toContain("503");
  });

  it("account-delete requires community withdraw-all before user deletion", () => {
    const path = join(process.cwd(), "supabase/functions/account-delete/index.ts");
    const source = readFileSync(path, "utf8");
    expect(source).toContain("community_waitlist_withdraw_all_for_user_v1");
    expect(source.indexOf("community_waitlist_withdraw_all_for_user_v1")).toBeLessThan(
      source.indexOf("auth.admin.deleteUser"),
    );
  });
});