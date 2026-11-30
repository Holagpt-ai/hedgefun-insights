import { describe, expect, it } from "vitest";
import { rollingFiveYearEntitlementFloorCap } from "@/lib/historical-backfill/catch-up-schedule";
import {
  EntitlementFloorResolutionError,
  entitlementReferenceSessionForExecution,
  firstTradingDayOnOrAfter,
  resolveAccessibleProviderEntitlementFloor,
} from "@/lib/historical-backfill/resolve-provider-entitlement-floor";

const timeframe403 = {
  httpStatus: 403,
  providerStatus: "NOT_AUTHORIZED",
  providerMessage: "Your plan doesn't include this data timeframe",
};

const ok200 = { httpStatus: 200, providerStatus: "OK", providerMessage: null };

describe("rollingFiveYearEntitlementFloorCap", () => {
  it("advances the calendar boundary day by day (leap-year reference)", () => {
    expect(rollingFiveYearEntitlementFloorCap("2024-02-29")).toBe("2019-03-01");
  });

  it("uses execution reference session from ET parts", () => {
    const ref = entitlementReferenceSessionForExecution(new Date("2026-11-30T18:00:00.000Z"));
    expect(ref).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("firstTradingDayOnOrAfter", () => {
  it("rolls Saturday caps to Monday", () => {
    expect(firstTradingDayOnOrAfter("2021-11-27")).toBe("2021-11-29");
  });

  it("keeps an ordinary Monday", () => {
    expect(firstTradingDayOnOrAfter("2021-11-29")).toBe("2021-11-29");
  });

  it("rolls Thanksgiving closure forward", () => {
    expect(firstTradingDayOnOrAfter("2026-11-26")).toBe("2026-11-27");
  });
});

describe("resolveAccessibleProviderEntitlementFloor", () => {
  it("walks forward when the calendar cap session is timeframe-denied", async () => {
    const result = await resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-30T17:00:00.000Z"),
      configuredFloor: "2021-11-30",
      probe: async (_symbol, sessionDate) => {
        if (sessionDate === "2021-11-30") return timeframe403;
        if (sessionDate === "2021-12-01") return ok200;
        if (sessionDate === "2021-11-29") return timeframe403;
        return ok200;
      },
    });
    expect(result.floor).toBe("2021-12-01");
    expect(result.probesUsed).toBeGreaterThan(0);
  });

  it("rejects expired configured floor without advancing past provider boundary", async () => {
    await expect(resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-30T17:00:00.000Z"),
      configuredFloor: "2021-11-30",
      maxWalkProbes: 2,
      probe: async () => timeframe403,
    })).rejects.toBeInstanceOf(EntitlementFloorResolutionError);
  });

  it("fails closed on invalid API credentials (non-timeframe 403)", async () => {
    await expect(resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-30T17:00:00.000Z"),
      probe: async () => ({
        httpStatus: 403,
        providerStatus: "NOT_AUTHORIZED",
        providerMessage: "Unknown API Key",
      }),
    })).rejects.toMatchObject({ kind: "PROVIDER_NOT_AUTHORIZED_OTHER" });
  });

  it("fails closed on rate limits", async () => {
    await expect(resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-30T17:00:00.000Z"),
      probe: async () => ({
        httpStatus: 429,
        providerStatus: "ERROR",
        providerMessage: "Rate limit",
      }),
    })).rejects.toMatchObject({ kind: "PROVIDER_RATE_LIMIT" });
  });

  it("fails closed on network / 5xx", async () => {
    await expect(resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-30T17:00:00.000Z"),
      probe: async () => ({
        httpStatus: 503,
        providerStatus: null,
        providerMessage: null,
      }),
    })).rejects.toMatchObject({ kind: "PROVIDER_RETRYABLE" });
  });

  it("counts provider probes through validation", async () => {
    const seen: string[] = [];
    const result = await resolveAccessibleProviderEntitlementFloor({
      now: new Date("2026-11-29T17:00:00.000Z"),
      configuredFloor: "2021-11-30",
      probe: async (_symbol, sessionDate) => {
        seen.push(sessionDate);
        if (sessionDate === "2021-11-29") return timeframe403;
        if (sessionDate === "2021-11-30") return ok200;
        return timeframe403;
      },
    });
    expect(result.floor).toBe("2021-11-30");
    expect(result.probesUsed).toBe(seen.length);
    expect(seen).toContain("2021-11-30");
    expect(seen).toContain("2021-11-29");
  });
});