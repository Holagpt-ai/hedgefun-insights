import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChartWorkspace } from "@/components/charts/ChartWorkspace";
import { WORKSPACE_INDICATOR_CONTROLS } from "@/lib/chart/indicator-draw-plan";
import type { ChartFreshness, ChartIndicatorId, OHLCVData } from "@/lib/chart/types";

vi.mock("@/components/charts/StocksistChart", () => ({
  default: (props: {
    ticker: string;
    showCrosshairTooltip?: boolean;
    activeIndicators?: Set<ChartIndicatorId>;
  }) => (
    <div
      data-testid="workspace-chart"
      data-indicators={[...(props.activeIndicators ?? [])].join(",")}
    >
      {props.ticker}:{String(props.showCrosshairTooltip)}
    </div>
  ),
}));

const freshness: ChartFreshness = {
  lastBarUtcMs: Date.parse("2026-12-19T20:00:00.000Z"),
  sourceAsOfMs: Date.parse("2026-12-19T20:00:00.000Z"),
  delayClass: "delayed",
  session: "regular",
  usesPriorSessionFallback: false,
  dataTimestamp: "2026-12-19T20:00:00.000Z",
};

const data: OHLCVData[] = Array.from({ length: 40 }, (_, i) => ({
  time: 1_700_000_000 + i * 60,
  open: 10 + i,
  high: 11 + i,
  low: 9 + i,
  close: 10.5 + i,
  volume: 1000 + i,
}));

describe("ChartWorkspace", () => {
  it("shows delayed-data honesty, accessible table and isolated copilot", () => {
    render(
      <ChartWorkspace ticker="AAPL" data={data} freshness={freshness} lang="en" />,
    );
    expect(screen.getByTestId("chart-delay-disclosure").textContent).toMatch(/15-minute delayed/i);
    expect(screen.getByText(/not real-time/i)).toBeInTheDocument();
    expect(screen.getByText(/price table/i)).toBeInTheDocument();
    expect(screen.getByTestId("chart-copilot-panel")).toHaveAttribute("data-copilot-state", "disabled");
    expect(screen.getByText(/isolated from the public AI Analyst route/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Explain" })).toBeInTheDocument();
  });

  it("renders Spanish copy and an honest extended-hours disclosure", () => {
    render(
      <ChartWorkspace ticker="AAPL" data={data} freshness={freshness} lang="es" />,
    );
    expect(screen.getByText(/no es tiempo real/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Explicar" })).toBeInTheDocument();
  });

  it("lets every displayed indicator control change the chart overlay or pane set", () => {
    render(
      <ChartWorkspace ticker="AAPL" data={data} freshness={freshness} lang="en" />,
    );
    const chart = screen.getByTestId("workspace-chart");
    expect(chart).toHaveAttribute("data-indicators", "volume,vwap");

    for (const id of WORKSPACE_INDICATOR_CONTROLS) {
      const button = screen.getByTestId(`workspace-indicator-${id}`);
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute("disabled");
      const before = new Set((chart.getAttribute("data-indicators") ?? "").split(",").filter(Boolean));
      fireEvent.click(button);
      const after = new Set((chart.getAttribute("data-indicators") ?? "").split(",").filter(Boolean));
      expect(after.has(id)).toBe(!before.has(id));
      fireEvent.click(button);
      const restored = new Set((chart.getAttribute("data-indicators") ?? "").split(",").filter(Boolean));
      expect(restored.has(id)).toBe(before.has(id));
    }
  });
});
