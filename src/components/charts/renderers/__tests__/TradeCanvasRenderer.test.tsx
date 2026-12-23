import { useEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TradeCanvasProps } from "@tradecanvas/react";
import { describe, expect, it, vi } from "vitest";
import TradeCanvasRenderer from "../TradeCanvasRenderer";

const fitContent = vi.hoisted(() => vi.fn());
const vendorRender = vi.hoisted(() => vi.fn<(props: TradeCanvasProps) => null>(() => null));
vi.mock("@tradecanvas/react", () => ({
  TradeCanvas: function MockTradeCanvas(props: TradeCanvasProps) {
    useEffect(() => {
      props.onReady?.({ fitContent } as unknown as Parameters<NonNullable<TradeCanvasProps["onReady"]>>[0]);
    }, []);
    return vendorRender(props);
  },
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

  it("refits when the history window changes and preserves the viewport when a bar updates", () => {
    fitContent.mockClear();
    const recent = { ...firstBar, time: "2026-12-21" };
    const earlier = { ...firstBar, time: "2026-11-22" };
    const { rerender } = render(<TradeCanvasRenderer ticker="VBIO" data={[recent]} />);
    expect(fitContent).toHaveBeenCalledTimes(1);

    rerender(<TradeCanvasRenderer ticker="VBIO" data={[earlier, recent]} />);
    expect(fitContent).toHaveBeenCalledTimes(2);

    rerender(<TradeCanvasRenderer ticker="VBIO" data={[earlier, { ...recent, close: 12 }]} />);
    expect(fitContent).toHaveBeenCalledTimes(2);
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
