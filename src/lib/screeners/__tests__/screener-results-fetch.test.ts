import { describe, expect, it } from "vitest";
import {
  SCREENER_RESULTS_SELECT_BASE,
  SCREENER_RESULTS_SELECT_WITH_RVOL_5M,
} from "@/lib/screeners/screener-results-fetch";

describe("screener results fetch rollout selects", () => {
  it("keeps base select free of rvol_5m for pre-migration fallback", () => {
    expect(SCREENER_RESULTS_SELECT_BASE.includes("rvol_5m")).toBe(false);
  });

  it("extends base select with rvol_5m only in the with-column variant", () => {
    expect(SCREENER_RESULTS_SELECT_WITH_RVOL_5M.includes("rvol_5m")).toBe(true);
    expect(
      SCREENER_RESULTS_SELECT_WITH_RVOL_5M.startsWith(
        SCREENER_RESULTS_SELECT_BASE.replace(",updated_at", ""),
      ),
    ).toBe(true);
  });
});