import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("public entry bundle imports", () => {
  it("does not statically import WatchlistV2Page from App.tsx", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).not.toMatch(/from\s+["']@\/pages\/watchlist\/WatchlistV2Page["']/);
    expect(app).toMatch(/LazyWatchlistPage/);
  });

  it("lazy-loads dashboard shell routes", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).not.toMatch(/from\s+["']@\/pages\/dashboard\/DashboardHome["']/);
    expect(app).toMatch(/LazyDashboardHome/);
  });
});