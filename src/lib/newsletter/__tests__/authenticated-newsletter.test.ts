import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  fetchAuthenticatedNewsletterStatus,
  subscribeAuthenticatedNewsletter,
} from "@/lib/newsletter/authenticated-newsletter";

const sessionHarness = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: () => sessionHarness.getSession(),
    },
  },
}));

function sessionForUser(userId: string) {
  return {
    data: {
      session: {
        access_token: `tok-${userId}`,
        user: { id: userId },
      },
    },
    error: null,
  };
}

describe("authenticated newsletter — session identity binding", () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    sessionHarness.getSession.mockResolvedValue(sessionForUser("user-a"));
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("rejects Account A request when session belongs to Account B (no Edge call)", async () => {
    sessionHarness.getSession.mockResolvedValue(sessionForUser("user-b"));

    const result = await fetchAuthenticatedNewsletterStatus("user-a");

    expect(result).toEqual({ kind: "unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects subscribe when initiating account does not match session", async () => {
    sessionHarness.getSession.mockResolvedValue(sessionForUser("user-b"));

    const result = await subscribeAuthenticatedNewsletter("user-a", { consent: true });

    expect(result).toEqual({ kind: "unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns unauthorized when session acquisition throws", async () => {
    sessionHarness.getSession.mockRejectedValue(new Error("session store offline"));
    const result = await fetchAuthenticatedNewsletterStatus("user-a");
    expect(result.kind).toBe("unauthorized");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns error on network failure after identity passes", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const result = await fetchAuthenticatedNewsletterStatus("user-a");
    expect(result.kind).toBe("error");
  });

  it("returns error when response is not ok", async () => {
    fetchMock.mockResolvedValue(new Response("fail", { status: 500 }));
    const result = await fetchAuthenticatedNewsletterStatus("user-a");
    expect(result.kind).toBe("error");
  });

  it("does not treat malformed body as unsubscribed", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    const result = await fetchAuthenticatedNewsletterStatus("user-a");
    expect(result.kind).toBe("error");
  });

  it("returns ok with subscribed flag when session matches", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ subscribed: true, unsubscribed_at: null }), {
        status: 200,
      }),
    );
    const result = await fetchAuthenticatedNewsletterStatus("user-a");
    expect(result).toEqual({
      kind: "ok",
      subscribed: true,
      unsubscribedAt: null,
    });
  });
});