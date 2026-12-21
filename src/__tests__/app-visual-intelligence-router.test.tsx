import { readFileSync } from "node:fs";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";

vi.mock("@/pages/Index", () => ({
  default: function IndexStub() {
    return <div data-testid="home-stub">Stocksist home</div>;
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn().mockImplementation(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      not: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      then: (resolve: (v: { data: unknown[]; error: null }) => void) =>
        Promise.resolve({ data: [], error: null }).then(resolve),
    })),
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
  },
}));

describe("App router + VisualIntelligenceProvider", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  it("nests VisualIntelligenceProvider inside BrowserRouter in App.tsx", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    const routerOpen = app.indexOf("<BrowserRouter>");
    const routerClose = app.indexOf("</BrowserRouter>");
    const viOpen = app.indexOf("<VisualIntelligenceProvider>");
    const viClose = app.indexOf("</VisualIntelligenceProvider>");
    expect(routerOpen).toBeGreaterThan(-1);
    expect(viOpen).toBeGreaterThan(routerOpen);
    expect(viClose).toBeLessThan(routerClose);
  });

  it("mounts App without useLocation Router context errors", async () => {
    window.history.pushState({}, "", "/");
    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId("home-stub")).toBeInTheDocument();
    });
  });
});