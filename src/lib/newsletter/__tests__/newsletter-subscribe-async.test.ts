import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { subscribeToNewsletter } from "@/lib/newsletter";

describe("subscribeToNewsletter — async HTTP outcomes", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("returns subscribed_welcome_pending when persistence succeeds but welcome fails", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          subscription_persisted: true,
          welcome_sent: false,
        }),
        { status: 200 },
      ),
    );
    const result = await subscribeToNewsletter("trader@example.com", "test", { consent: true });
    expect(result.status).toBe("subscribed_welcome_pending");
  });

  it("returns duplicate for idempotent active signup", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "duplicate" }), { status: 200 }),
    );
    const result = await subscribeToNewsletter("trader@example.com", "test", { consent: true });
    expect(result.status).toBe("duplicate");
  });
});