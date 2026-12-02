import { describe, expect, it, vi } from "vitest";
import {
  parseBehaviorProfileBridgeEndpoint,
  verifyBehaviorProfileBridgeConnection,
} from "@/lib/behavior-profile/behavior-profile-bridge-guard";
import { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";

const PROD_BRIDGE =
  "https://zcjptaolpumhtlwhlemq.supabase.co/functions/v1/radar-worker-bridge";

describe("behavior profile bridge guard", () => {
  it("parses production bridge host", () => {
    const endpoint = parseBehaviorProfileBridgeEndpoint(PROD_BRIDGE);
    expect(endpoint.hostname).toBe("zcjptaolpumhtlwhlemq.supabase.co");
    expect(endpoint.hostMatchesProject).toBe(true);
    expect(endpoint.pathname).toContain("radar-worker-bridge");
  });

  it("rejects non-https bridge urls", () => {
    expect(() => parseBehaviorProfileBridgeEndpoint("http://zcjptaolpumhtlwhlemq.supabase.co/x"))
      .toThrow(/https/);
  });

  it("marks foreign hosts as non-matching project", () => {
    const endpoint = parseBehaviorProfileBridgeEndpoint(
      "https://other-project.supabase.co/functions/v1/radar-worker-bridge",
    );
    expect(endpoint.hostMatchesProject).toBe(false);
  });

  it("verifies list_candidates probe success", async () => {
    const call = vi.fn(async () => ({ ok: true, result: [] }));
    const bridge = { call } as unknown as HistoricalBridgeClient;
    const identity = await verifyBehaviorProfileBridgeConnection(bridge, PROD_BRIDGE);
    expect(identity.verified).toBe(true);
    expect(identity.canListCandidates).toBe(true);
    expect(call).toHaveBeenCalledWith("behavior_profile_list_candidates", {
      after_security_id: null,
      page_limit: 1,
    });
  });

  it("fails closed when probe throws", async () => {
    const bridge = {
      call: vi.fn(async () => {
        throw new Error("bridge unauthorized");
      }),
    } as unknown as HistoricalBridgeClient;
    const identity = await verifyBehaviorProfileBridgeConnection(bridge, PROD_BRIDGE);
    expect(identity.verified).toBe(false);
    expect(identity.canListCandidates).toBe(false);
  });

  it("fails closed when host does not match production project", async () => {
    const call = vi.fn();
    const bridge = { call } as unknown as HistoricalBridgeClient;
    const identity = await verifyBehaviorProfileBridgeConnection(
      bridge,
      "https://wrong.supabase.co/functions/v1/radar-worker-bridge",
    );
    expect(identity.verified).toBe(false);
    expect(call).not.toHaveBeenCalled();
  });
});