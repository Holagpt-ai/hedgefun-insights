import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { usePublicStockCatalystSummary } from "@/hooks/usePublicStockCatalystSummary";

const { publicRead, privateHook } = vi.hoisted(() => ({
  publicRead: vi.fn(),
  privateHook: vi.fn(() => ({ isPending: true })),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/hooks/useRecentCatalystEnrichment", () => ({ useRecentCatalystEnrichment: privateHook }));
vi.mock("@/lib/catalyst/public-catalyst-calendar", () => ({ fetchPublicCatalystCalendarRange: publicRead }));

function renderSummary() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => usePublicStockCatalystSummary(" vbio ", null), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => vi.clearAllMocks());

it("uses the public feed and resolves a complete empty result for a guest", async () => {
  publicRead.mockResolvedValue({ events: [], coverageIncomplete: false });
  const { result } = renderSummary();
  await waitFor(() => expect(result.current).toEqual({ status: "none" }));
  expect(privateHook).toHaveBeenCalledWith(["VBIO"], "market_pulse", false);
  expect(publicRead).toHaveBeenCalledWith(expect.any(String), expect.any(String), {
    complete: true,
    signal: expect.any(AbortSignal),
  });
});

it("does not claim no catalyst when guest coverage is incomplete", async () => {
  publicRead.mockResolvedValue({ events: [], coverageIncomplete: true });
  const { result } = renderSummary();
  await waitFor(() => expect(result.current).toEqual({ status: "unavailable" }));
});

it("keeps the verified issuer headline and its source in the guest panel", async () => {
  const published = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  publicRead.mockResolvedValue({
    coverageIncomplete: false,
    events: [{
      id: "fixture-vbio",
      dedupe_key: "fixture-vbio",
      symbol: "VBIO",
      company_name: "Valion Bio, Inc.",
      event_type: "product_contract",
      verification_state: "provider_reported",
      event_date: published.slice(0, 10),
      event_time: null,
      time_of_day: null,
      title: "VBIO announces new manufacturing contract",
      description: null,
      source_name: "Company press release",
      source_url: "https://example.com/release",
      provider: "polygon",
      related_symbols: [],
      facts: {},
      published_at: published,
      attribution_class: "direct",
      ticker_specific: true,
    }],
  });
  const { result } = renderSummary();
  await waitFor(() => expect(result.current).toMatchObject({
    status: "verified",
    catalyst: { eventId: "fixture-vbio", sourceUrl: "https://example.com/release" },
  }));
});
