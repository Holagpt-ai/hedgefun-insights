import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("TradeCanvas compatibility gate (source)", () => {
  const renderer = readFileSync("src/components/charts/renderers/TradeCanvasRenderer.tsx", "utf8");
  const facade = readFileSync("src/components/charts/StocksistChart.tsx", "utf8");
  const vite = readFileSync("vite.config.ts", "utf8");
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
    dependencies: Record<string, string>;
  };

  it("keeps TradeCanvas behind a lazy adapter with a lightweight fallback", () => {
    expect(facade).toMatch(/lazy\(\(\) => import\("\.\/renderers\/TradeCanvasRenderer"\)\)/);
    expect(facade).toMatch(/LightweightChartsRenderer/);
    expect(vite).toMatch(/vendor-tradecanvas/);
    expect(vite).toMatch(/vendor-lwc/);
  });

  it("does not wire Binance, a live stream, or the paper broker", () => {
    expect(renderer).toMatch(/stream=\{false\}/);
    expect(renderer).not.toMatch(/BinanceAdapter/);
    expect(renderer).not.toMatch(/PaperBroker|paperBroker/);
    expect(renderer).toMatch(/trading: false/);
    expect(renderer).toMatch(/data=\{bars\}/);
  });

  it("records MIT-licensed TradeCanvas packages", () => {
    expect(pkg.dependencies["@tradecanvas/react"]).toBeTruthy();
    expect(pkg.dependencies["@tradecanvas/chart"]).toBeTruthy();
    const license = readFileSync("node_modules/@tradecanvas/react/LICENSE", "utf8");
    expect(license).toMatch(/MIT License/);
  });
});
