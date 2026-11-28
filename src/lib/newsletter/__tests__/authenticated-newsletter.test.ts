import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fetchAuthenticatedNewsletterStatus } from "@/lib/newsletter/authenticated-newsletter";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "tok" } },
      }),
    },
  },
}));

describe("fetchAuthenticatedNewsletterStatus", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("returns error on network failure", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline"));
    const result = await fetchAuthenticatedNewsletterStatus();
    expect(result.kind).toBe("error");
  });

  it("returns error when response is not ok", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("fail", { status: 500 }));
    const result = await fetchAuthenticatedNewsletterStatus();
    expect(result.kind).toBe("error");
  });

  it("does not treat malformed body as unsubscribed", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );
    const result = await fetchAuthenticatedNewsletterStatus();
    expect(result.kind).toBe("error");
  });

  it("returns ok with subscribed flag", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ subscribed: true, unsubscribed_at: null }), {
        status: 200,
      }),
    );
    const result = await fetchAuthenticatedNewsletterStatus();
    expect(result).toEqual({
      kind: "ok",
      subscribed: true,
      unsubscribedAt: null,
    });
  });
});