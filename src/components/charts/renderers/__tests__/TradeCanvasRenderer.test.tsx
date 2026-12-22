import { fireEvent, render, screen } from "@testing-library/react";
import type { TradeCanvasProps } from "@tradecanvas/react";
import { describe, expect, it, vi } from "vitest";
import TradeCanvasRenderer from "../TradeCanvasRenderer";

const vendorRender = vi.hoisted(() => vi.fn<(props: TradeCanvasProps) => null>(() => null));
vi.mock("@tradecanvas/react", () => ({
  TradeCanvas: (props: TradeCanvasProps) => vendorRender(props),
}));

const firstBar = { time: 1_700_000_000, open: 10, high: 12, low: 9, close: 11, volume: 300 };

describe("TradeCanvas renderer", () => {
  it("passes raw timestamped bars to Heikin-Ashi and prohibits streaming and trading", () => {
    const change = vi.fn();
    render(<TradeCanvasRenderer ticker="AAPL" data={[firstBar]} onChartTypeChange={change} showCrosshairTooltip />);
    fireEvent.click(screen.getByRole("button", { name: "Heikin-Ashi" }));

    expect(change).toHaveBeenCalledWith("heikinashi");
    const props = vendorRender.mock.lastCall?.[0];
    expect(props).toMatchObject({
      chartType: "heikinAshi",
      data: [{ ...firstBar, time: 1_700_000_000_000 }],
      stream: false,
      features: { trading: false, tradingContextMenu: false, depth: false, crosshairTooltip: true },
    });
    expect(props?.adapter).toBeUndefined();
    expect(props?.feed).toBeUndefined();
  });

  it("honors controlled studies and uses UTC for date-only bars", () => {
    render(
      <TradeCanvasRenderer
        ticker="AAPL"
        data={[{ ...firstBar, time: "2026-12-21" }]}
        hideToolbar
        activeIndicators={new Set(["sma50", "vwap", "rsi"])}
      />,
    );

    expect(screen.queryByRole("button", { name: "Heikin-Ashi" })).toBeNull();
    expect(vendorRender.mock.lastCall?.[0]).toMatchObject({
      data: [{ ...firstBar, time: Date.UTC(2026, 11, 21) }],
      options: { timeZone: "UTC" },
      features: { volume: false, crosshairTooltip: false },
      indicators: [{ id: "sma", params: { period: 50 } }, { id: "vwap", params: { anchor: "all" } }, "rsi"],
    });
  });
});
