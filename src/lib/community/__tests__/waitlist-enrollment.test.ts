import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  communityWaitlistAcknowledged,
  enrollInCommunityWaitlist,
} from "@/lib/community/waitlist-enrollment";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "token-1" } },
      }),
    },
  },
}));

describe("community waitlist enrollment", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
    vi.stubEnv("VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED", "false");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("acknowledges enrolled and duplicate community status", () => {
    expect(communityWaitlistAcknowledged("enrolled")).toBe(true);
    expect(communityWaitlistAcknowledged("duplicate")).toBe(true);
    expect(communityWaitlistAcknowledged("error")).toBe(false);
    expect(communityWaitlistAcknowledged("unavailable")).toBe(false);
  });

  it("does not call backend or claim success before activation", async () => {
    const result = await enrollInCommunityWaitlist("trader@example.com", { consent: true });
    expect(result.status).toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires explicit ok and status in the response when backend is enabled", async () => {
    vi.stubEnv("VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED", "true");
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, status: "enrolled" }),
    });
    const result = await enrollInCommunityWaitlist("trader@example.com", { consent: true });
    expect(result.status).toBe("enrolled");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/functions/v1/community-waitlist-enroll"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("treats malformed success HTTP 200 without ok:true as error", async () => {
    vi.stubEnv("VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED", "true");
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ status: "enrolled" }),
    });
    const result = await enrollInCommunityWaitlist("trader@example.com", { consent: true });
    expect(result.status).toBe("error");
  });

  it("surfaces community duplicate separately from newsletter duplicate", async () => {
    vi.stubEnv("VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED", "true");
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, status: "duplicate" }),
    });
    const result = await enrollInCommunityWaitlist("existing@example.com", { consent: true });
    expect(result.status).toBe("duplicate");
  });
});