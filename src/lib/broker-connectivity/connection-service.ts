import type { ReadOnlyBrokerAdapter } from "@/lib/broker-connectivity/read-only-adapter";
import type { BrokerConnectionState } from "@/lib/broker-connectivity/types";
import { BROKER_CREDENTIAL_STORE_UNAVAILABLE } from "@/lib/broker-connectivity/credential-contract";

export interface BrokerIntegrationRecord {
  integrationId: string;
  userId: string;
  providerId: string;
  authorizationState: BrokerConnectionState;
}

export type BrokerConnectionRequest = {
  integrationId: string;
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
        | "BROKER_CONNECTION_DISABLED"
        | "BROKER_UNAUTHENTICATED"
        | "BROKER_INTEGRATION_FORBIDDEN"
        | "BROKER_AUTHORIZATION_EXPIRED"
        | "BROKER_AUTHORIZATION_REVOKED"
        | "BROKER_CONNECTION_NOT_USABLE";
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
  resolveAuthenticatedUserId: () => string | null;
  resolvePolicy: (userId: string) => BrokerConnectionPolicy;
  resolveIntegration: (
    userId: string,
    integrationId: string,
  ) => Promise<BrokerIntegrationRecord | null>;
  resolveReadOnlyAdapter: (
    userId: string,
    providerId: string,
  ) => ReadOnlyBrokerAdapter | null;
}

const USABLE_AUTHORIZATION: ReadonlySet<BrokerConnectionState> = new Set([
  "connected",
  "synchronized",
  "partial",
]);

/** Fail-closed connection gate — no OAuth callbacks in R09. */
export class BrokerConnectionService {
  private readonly resolveAuthenticatedUserId: () => string | null;
  private readonly resolvePolicy: (userId: string) => BrokerConnectionPolicy;
  private readonly resolveIntegration: (
    userId: string,
    integrationId: string,
  ) => Promise<BrokerIntegrationRecord | null>;
  private readonly resolveReadOnlyAdapter: (
    userId: string,
    providerId: string,
  ) => ReadOnlyBrokerAdapter | null;

  constructor(deps: BrokerConnectionServiceDeps) {
    this.resolveAuthenticatedUserId = deps.resolveAuthenticatedUserId;
    this.resolvePolicy = deps.resolvePolicy;
    this.resolveIntegration = deps.resolveIntegration;
    this.resolveReadOnlyAdapter = deps.resolveReadOnlyAdapter;
  }

  async connect(request: BrokerConnectionRequest): Promise<BrokerConnectionResult> {
    const userId = this.resolveAuthenticatedUserId();
    if (!userId) {
      return {
        ok: false,
        code: "BROKER_UNAUTHENTICATED",
        retryable: false,
      };
    }

    const policy = this.resolvePolicy(userId);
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

    const integration = await this.resolveIntegration(userId, request.integrationId);
    if (
      !integration ||
      integration.userId !== userId ||
      integration.providerId !== request.providerId
    ) {
      return {
        ok: false,
        code: "BROKER_INTEGRATION_FORBIDDEN",
        retryable: false,
      };
    }

    if (integration.authorizationState === "authorization_expired") {
      return {
        ok: false,
        code: "BROKER_AUTHORIZATION_EXPIRED",
        retryable: false,
      };
    }
    if (integration.authorizationState === "revoked") {
      return {
        ok: false,
        code: "BROKER_AUTHORIZATION_REVOKED",
        retryable: false,
      };
    }
    if (!USABLE_AUTHORIZATION.has(integration.authorizationState)) {
      return {
        ok: false,
        code: "BROKER_CONNECTION_NOT_USABLE",
        retryable: true,
      };
    }

    const adapter = this.resolveReadOnlyAdapter(userId, request.providerId);
    if (!adapter) {
      return {
        ok: false,
        code: "BROKER_PROVIDER_NOT_CONFIGURED",
        retryable: false,
      };
    }
    const status = await adapter.getConnectionStatus();
    if (
      status.state === "authorization_expired" ||
      status.state === "revoked" ||
      status.state === "disconnected"
    ) {
      return {
        ok: false,
        code:
          status.state === "revoked"
            ? "BROKER_AUTHORIZATION_REVOKED"
            : status.state === "authorization_expired"
              ? "BROKER_AUTHORIZATION_EXPIRED"
              : "BROKER_CONNECTION_NOT_USABLE",
        retryable: false,
      };
    }
    return { ok: true, adapter, state: status.state };
  }
}