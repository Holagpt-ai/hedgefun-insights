import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChartWorkspace } from "@/components/charts/ChartWorkspace";
import type { ChartFreshness, OHLCVData } from "@/lib/chart/types";

vi.mock("@/components/charts/StocksistChart", () => ({
  default: (props: { ticker: string; showCrosshairTooltip?: boolean }) => (
    <div data-testid="workspace-chart">{props.ticker}:{String(props.showCrosshairTooltip)}</div>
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

const data: OHLCVData[] = [
  { time: 1700000000, open: 10, high: 11, low: 9, close: 10.5, volume: 1000 },
];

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
});
