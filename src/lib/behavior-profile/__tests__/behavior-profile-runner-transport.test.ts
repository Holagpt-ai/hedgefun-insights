import { afterEach, describe, expect, it } from "vitest";
import { resolveHistoricalPersistenceTransport } from "@/lib/persistence/historical-persistence";

const BRIDGE_KEYS = ["RADAR_BRIDGE_URL", "RADAR_WORKER_SECRET"] as const;
const DB_KEYS = [
  "HISTORICAL_PRODUCTION_DATABASE_URL",
  "LOVABLE_DB_MIGRATION_URL",
  "SUPABASE_DB_URL",
  "DATABASE_URL",
] as const;

function clearEnv(keys: readonly string[]): void {
  for (const key of keys) delete process.env[key];
}

afterEach(() => {
  clearEnv([...BRIDGE_KEYS, ...DB_KEYS]);
});

describe("behavior profile runner transport", () => {
  it("prefers bridge when bridge credentials are present", () => {
    process.env.RADAR_BRIDGE_URL = "https://zcjptaolpumhtlwhlemq.supabase.co/functions/v1/radar-worker-bridge";
    process.env.RADAR_WORKER_SECRET = "secret";
    process.env.SUPABASE_DB_URL = "postgresql://postgres.x@db.x.supabase.co:5432/postgres";
    expect(resolveHistoricalPersistenceTransport()).toBe("bridge");
  });

  it("uses postgres when only database url is configured", () => {
    process.env.HISTORICAL_PRODUCTION_DATABASE_URL =
      "postgresql://postgres.zcjptaolpumhtlwhlemq@aws-0-us-east-1.pooler.supabase.com:6543/postgres";
    expect(resolveHistoricalPersistenceTransport()).toBe("postgres");
  });

  it("throws when neither bridge nor postgres url is configured", () => {
    expect(() => resolveHistoricalPersistenceTransport()).toThrow(/RADAR_BRIDGE_URL/);
  });
});