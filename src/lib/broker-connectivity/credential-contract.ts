/**
 * Server-side credential store contract — no implementation until owner selects provider (R09).
 * Never store secrets in journal_integrations.settings, browser storage, or VITE_* env.
 */

export type BrokerCredentialStatus =
  | "unavailable"
  | "missing"
  | "active"
  | "expired"
  | "revoked";

export interface BrokerCredentialMetadata {
  providerId: string;
  connectionId: string;
  userId: string;
  status: BrokerCredentialStatus;
  scopes: readonly string[];
  expiresAt: string | null;
  updatedAt: string;
}

export interface BrokerCredentialStore {
  readonly implementation: "unconfigured" | "configured";
  getMetadata(connectionId: string): Promise<BrokerCredentialMetadata | null>;
}

export class UnconfiguredBrokerCredentialStore implements BrokerCredentialStore {
  readonly implementation = "unconfigured" as const;

  async getMetadata(): Promise<BrokerCredentialMetadata | null> {
    return null;
  }
}

export const BROKER_CREDENTIAL_STORE_UNAVAILABLE =
  "BROKER_CREDENTIAL_STORE_UNAVAILABLE" as const;