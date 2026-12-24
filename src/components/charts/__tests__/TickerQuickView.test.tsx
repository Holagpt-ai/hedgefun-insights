import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TickerQuickView,
  TICKER_QUICK_VIEW_CLOSE_DELAY_MS,
} from "@/components/charts/TickerQuickView";
import {
  resetVisualIntelligenceBusForTests,
  subscribeVisualIntelligence,
} from "@/lib/visual-intelligence/action-bus";

vi.mock("@/components/charts/TradeCanvasPlots", () => ({
  TradeCanvasSparkline: () => <div data-testid="mini-chart" />,
}));

function renderQuickView() {
  return render(
    <MemoryRouter>
      <TickerQuickView symbol="MSFT" href="/stocks/MSFT" series={[
        { time: "2026-12-22", open: 100, high: 101, low: 99, close: 100, volume: 1000 },
        { time: "2026-12-23", open: 100, high: 103, low: 99, close: 102, volume: 1000 },
      ]}>MSFT</TickerQuickView>
    </MemoryRouter>,
  );
}

describe("TickerQuickView", () => {
  beforeEach(() => {
    resetVisualIntelligenceBusForTests();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: query.includes("hover: hover"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    resetVisualIntelligenceBusForTests();
  });

  it("keeps a real ticker link without requiring hover", () => {
    renderQuickView();
    const link = screen.getByRole("link", { name: "MSFT" });
    expect(link).toHaveAttribute("href", "/stocks/MSFT");
    expect(screen.queryByTestId("mini-chart")).toBeNull();
  });

  it("opens a desktop preview on hover and keyboard focus", () => {
    renderQuickView();
    const link = screen.getByRole("link", { name: "MSFT" });
    fireEvent.mouseEnter(screen.getByTestId("ticker-quick-view"));
    expect(screen.getByText(/delayed 15 minutes/i)).toBeInTheDocument();
    fireEvent.focus(link);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("keeps the preview open while pointer moves from ticker into the preview", async () => {
    renderQuickView();
    const wrap = screen.getByTestId("ticker-quick-view");
    fireEvent.mouseEnter(wrap);
    const preview = screen.getByTestId("ticker-quick-view-preview");
    fireEvent.mouseLeave(wrap, { relatedTarget: document.body });
    fireEvent.mouseEnter(preview);
    act(() => {
      vi.advanceTimersByTime(TICKER_QUICK_VIEW_CLOSE_DELAY_MS + 40);
    });
    expect(screen.getByTestId("ticker-quick-view-preview")).toBeInTheDocument();
    vi.useRealTimers();
    expect(await screen.findByTestId("mini-chart")).toBeInTheDocument();
  });

  it("moves keyboard focus into the preview and activates Open full chart and Explain", () => {
    const received: string[] = [];
    const unsub = subscribeVisualIntelligence((action) => received.push(action.intent));
    renderQuickView();
    const ticker = screen.getByRole("link", { name: "MSFT" });
    fireEvent.focus(ticker);
    const preview = screen.getByTestId("ticker-quick-view-preview");
    const openChart = screen.getByRole("link", { name: /open full chart/i });
    fireEvent.blur(ticker, { relatedTarget: openChart });
    fireEvent.focus(openChart);
    act(() => {
      vi.advanceTimersByTime(TICKER_QUICK_VIEW_CLOSE_DELAY_MS + 40);
    });
    expect(preview).toBeInTheDocument();
    expect(openChart).toHaveAttribute("href", "/chart/MSFT");
    fireEvent.click(openChart);

    const explain = screen.getByRole("button", { name: "Explain" });
    fireEvent.blur(openChart, { relatedTarget: explain });
    fireEvent.focus(explain);
    fireEvent.click(explain);
    expect(received).toEqual(["explain"]);
    expect(screen.getByTestId("ticker-quick-view-preview")).toBeInTheDocument();
    unsub();
  });

  it("exposes a mobile preview control that does not replace the ticker link", () => {
    renderQuickView();
    expect(screen.getByRole("button", { name: /ticker preview/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "MSFT" })).toBeInTheDocument();
  });
});
