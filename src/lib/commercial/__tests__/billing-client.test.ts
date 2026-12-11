import { describe, expect, it, vi, beforeEach } from "vitest";
import { startCommercialCheckout } from "@/lib/commercial/billing-client";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

vi.mock("@/lib/commercial/payment-activation", () => ({
  isSelfServiceBillingEnabled: vi.fn(),
}));

import { supabase } from "@/integrations/supabase/client";
import { isSelfServiceBillingEnabled } from "@/lib/commercial/payment-activation";

describe("billing client", () => {
  beforeEach(() => {
    vi.mocked(isSelfServiceBillingEnabled).mockReset();
    vi.mocked(supabase.functions.invoke).mockReset();
  });

  it("refuses checkout when self-service billing is disabled", async () => {
    vi.mocked(isSelfServiceBillingEnabled).mockReturnValue(false);
    const result = await startCommercialCheckout("pro_monthly");
    expect(result).toMatchObject({ ok: false, code: "billing_disabled" });
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it("does not treat redirect alone as paid success", async () => {
    vi.mocked(isSelfServiceBillingEnabled).mockReturnValue(true);
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: { url: "https://checkout.example/session" },
      error: null,
    });
    const result = await startCommercialCheckout("pro_monthly");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.url).toContain("checkout.example");
  });
});