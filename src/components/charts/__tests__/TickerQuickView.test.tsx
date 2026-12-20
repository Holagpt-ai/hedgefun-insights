import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TickerQuickView } from "@/components/charts/TickerQuickView";

vi.mock("@/components/charts/StocksistChart", () => ({
  default: () => <div data-testid="mini-chart" />,
}));

describe("TickerQuickView", () => {
  beforeEach(() => {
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
  });

  it("keeps a real ticker link without requiring hover", () => {
    render(
      <MemoryRouter>
        <TickerQuickView symbol="MSFT" href="/stocks/MSFT">MSFT</TickerQuickView>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "MSFT" });
    expect(link).toHaveAttribute("href", "/stocks/MSFT");
    expect(screen.queryByTestId("mini-chart")).toBeNull();
  });

  it("opens a desktop preview on hover and keyboard focus", () => {
    render(
      <MemoryRouter>
        <TickerQuickView symbol="MSFT" href="/stocks/MSFT">MSFT</TickerQuickView>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "MSFT" });
    fireEvent.mouseEnter(link);
    expect(screen.getByText(/delayed 15 minutes/i)).toBeInTheDocument();
    fireEvent.mouseLeave(link);
    fireEvent.focus(link);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("exposes a mobile preview control that does not replace the ticker link", () => {
    render(
      <MemoryRouter>
        <TickerQuickView symbol="MSFT" href="/stocks/MSFT">MSFT</TickerQuickView>
      </MemoryRouter>,
    );
    expect(screen.getByRole("button", { name: /ticker preview/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "MSFT" })).toBeInTheDocument();
  });
});
