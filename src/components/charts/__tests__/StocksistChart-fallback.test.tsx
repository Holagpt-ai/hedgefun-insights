import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import StocksistChart from "../StocksistChart";

const trackEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ trackEvent }));
vi.mock("@/config/chart-renderer.config", () => ({
  isTradeCanvasEnabled: () => true,
  resolveChartRenderer: () => "tradecanvas",
}));
vi.mock("../renderers/TradeCanvasRenderer", () => ({
  default: () => { throw new Error("Renderer failure"); },
}));
vi.mock("../renderers/LightweightChartsRenderer", () => ({
  default: () => <div>Fallback renderer</div>,
}));

it("labels a TradeCanvas failure and reports it once", async () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    render(<StocksistChart ticker="WMT" data={[]} />);
    expect(await screen.findByRole("status")).toHaveTextContent("Showing the fallback chart");
    expect(screen.getByText("Fallback renderer")).toBeInTheDocument();
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith("chart_renderer_fallback", {
      renderer: "tradecanvas",
      fallback: "lightweight",
    });
  } finally {
    consoleError.mockRestore();
  }
});
