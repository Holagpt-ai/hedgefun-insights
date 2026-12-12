import type { ReadOnlyBrokerAdapter } from "@/lib/broker-connectivity/read-only-adapter";
import type { BrokerConnectionState } from "@/lib/broker-connectivity/types";
import { BROKER_CREDENTIAL_STORE_UNAVAILABLE } from "@/lib/broker-connectivity/credential-contract";

export type BrokerConnectionRequest = {
  userId: string;
  providerId: string;
};

export type BrokerConnectionResult =
  | { ok: true; adapter: ReadOnlyBrokerAdapter; state: BrokerConnectionState }
  | {
    ok: false;
    code:
      | typeof BROKER_CREDENTIAL_STORE_UNAVAILABLE
      | "BROKER_PROVIDER_NOT_CONFIGURED"
      | "BROKER_OWNER_NOT_AUTHORIZED"
      | "BROKER_CONNECTION_DISABLED";
    retryable: boolean;
  };

export interface BrokerConnectionPolicy {
  ownerAuthorized: boolean;
  configuredProviderId: string | null;
  connectionsEnabled: boolean;
  /** Fixture/tests only — production default false until credential store ships. */
  credentialsReady: boolean;
}

export interface BrokerConnectionServiceDeps {
  resolvePolicy: () => BrokerConnectionPolicy;
  resolveReadOnlyAdapter: (
    providerId: string,
  ) => ReadOnlyBrokerAdapter | null;
}

/** Fail-closed connection gate — no OAuth callbacks in R09. */
export class BrokerConnectionService {
  private readonly resolvePolicy: () => BrokerConnectionPolicy;
  private readonly resolveReadOnlyAdapter: (
    providerId: string,
  ) => ReadOnlyBrokerAdapter | null;

  constructor(deps: BrokerConnectionServiceDeps) {
    this.resolvePolicy = deps.resolvePolicy;
    this.resolveReadOnlyAdapter = deps.resolveReadOnlyAdapter;
  }

  async connect(
    request: BrokerConnectionRequest,
  ): Promise<BrokerConnectionResult> {
    const policy = this.resolvePolicy();
    if (!policy.connectionsEnabled) {
      return {
        ok: false,
        code: "BROKER_CONNECTION_DISABLED",
        retryable: false,
      };
    }
    if (!policy.ownerAuthorized) {
      return {
        ok: false,
        code: "BROKER_OWNER_NOT_AUTHORIZED",
        retryable: false,
      };
    }
    if (
      !policy.configuredProviderId ||
      policy.configuredProviderId !== request.providerId
    ) {
      return {
        ok: false,
        code: "BROKER_PROVIDER_NOT_CONFIGURED",
        retryable: false,
      };
    }
    if (!policy.credentialsReady) {
      return {
        ok: false,
        code: BROKER_CREDENTIAL_STORE_UNAVAILABLE,
        retryable: true,
      };
    }
    const adapter = this.resolveReadOnlyAdapter(request.providerId);
    if (!adapter) {
      return {
        ok: false,
        code: "BROKER_PROVIDER_NOT_CONFIGURED",
        retryable: false,
      };
    }
    const status = await adapter.getConnectionStatus();
    return { ok: true, adapter, state: status.state };
  }
}