import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  communityWaitlistAcknowledged,
  enrollInCommunityWaitlist,
} from "@/lib/community/waitlist-enrollment";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("acknowledges enrolled and duplicate community status", () => {
    expect(communityWaitlistAcknowledged("enrolled")).toBe(true);
    expect(communityWaitlistAcknowledged("duplicate")).toBe(true);
    expect(communityWaitlistAcknowledged("error")).toBe(false);
  });

  it("records distinct community interest without newsletter success semantics", async () => {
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

  it("surfaces community duplicate separately from newsletter duplicate", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, status: "duplicate" }),
    });
    const result = await enrollInCommunityWaitlist("existing@example.com", { consent: true });
    expect(result.status).toBe("duplicate");
  });
});