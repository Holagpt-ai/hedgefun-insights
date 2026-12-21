import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ChartIntelligencePanel } from "@/components/charts/ChartIntelligencePanel";
import { VisualIntelligenceProvider } from "@/components/visual-intelligence/VisualIntelligenceProvider";

vi.mock("@/config/chart-renderer.config", () => ({
  isChartCopilotEnabled: () => false,
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "en" }),
}));

const freshness = {
  lastBarUtcMs: Date.now(),
  sourceAsOfMs: Date.now(),
  delayClass: "delayed" as const,
  session: "regular" as const,
  usesPriorSessionFallback: false,
  dataTimestamp: new Date().toISOString(),
};

describe("ChartIntelligencePanel", () => {
  it("shows disabled copilot disclosure without mounting provider answers", () => {
    render(
      <MemoryRouter>
        <VisualIntelligenceProvider>
          <ChartIntelligencePanel ticker="AAPL" data={[]} freshness={freshness} lang="en" />
        </VisualIntelligenceProvider>
      </MemoryRouter>,
    );
    const panel = screen.getByTestId("chart-intelligence-panel");
    expect(panel).toHaveAttribute("data-chart-ai-state", "disabled");
    expect(panel.textContent?.toLowerCase()).toMatch(/delayed/);
  });
});