import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RENDERER_TOOLBAR_INDICATORS } from "@/lib/chart/indicator-draw-plan";
import type { OHLCVData } from "@/lib/chart/types";

const setData = vi.fn();
const addSeries = vi.fn(() => ({ setData }));
const addPaneSeries = vi.fn(() => ({ setData }));
const addPane = vi.fn(() => ({
  addSeries: addPaneSeries,
  setStretchFactor: vi.fn(),
}));

vi.mock("lightweight-charts", () => ({
  createChart: vi.fn(() => ({
    addSeries,
    addPane,
    panes: () => [{ setStretchFactor: vi.fn() }],
    priceScale: () => ({ applyOptions: vi.fn() }),
    timeScale: () => ({ fitContent: vi.fn() }),
    applyOptions: vi.fn(),
    remove: vi.fn(),
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
  })),
  ColorType: { Solid: "solid" },
  CrosshairMode: { Normal: 0 },
  CandlestickSeries: { type: "Candlestick" },
  LineSeries: { type: "Line" },
  AreaSeries: { type: "Area" },
  HistogramSeries: { type: "Histogram" },
}));

import LightweightChartsRenderer from "@/components/charts/renderers/LightweightChartsRenderer";

const data: OHLCVData[] = Array.from({ length: 40 }, (_, i) => ({
  time: 1_700_000_000 + i * 60,
  open: 10 + i,
  high: 11 + i,
  low: 9 + i,
  close: 10.5 + i,
  volume: 1_000 + i,
}));

describe("LightweightChartsRenderer indicator controls", () => {
  beforeEach(() => {
    addSeries.mockClear();
    addPane.mockClear();
    addPaneSeries.mockClear();
    setData.mockClear();
    class ResizeObserverStub {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    HTMLElement.prototype.getBoundingClientRect = () => ({
      width: 800,
      height: 400,
      top: 0,
      left: 0,
      bottom: 400,
      right: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 800,
    });
  });

  it("exposes a drawable control for every listed indicator", async () => {
    render(
      <LightweightChartsRenderer
        data={data}
        ticker="AAPL"
        activeIndicators={new Set(["volume", "ema20", "vwap", "rsi", "macd"])}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId("chart-indicator-ema20")).toBeInTheDocument();
      expect(addPane).toHaveBeenCalled();
    });
    for (const item of RENDERER_TOOLBAR_INDICATORS) {
      const button = screen.getByTestId(`chart-indicator-${item.id}`);
      expect(button).toBeEnabled();
      expect(button).toHaveTextContent(item.label);
    }
    fireEvent.click(screen.getByTestId("chart-indicator-ema20"));
  });
});
