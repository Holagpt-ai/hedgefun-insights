import { describe, expect, it } from "vitest";
import {
  parseProductionDatabaseEndpoint,
  PRODUCTION_PROJECT_REF,
} from "@/lib/persistence/production-database";

describe("parseProductionDatabaseEndpoint", () => {
  const direct = `postgresql://postgres:secret@db.${PRODUCTION_PROJECT_REF}.supabase.co:5432/postgres`;

  it("accepts the direct Supabase database host", () => {
    const endpoint = parseProductionDatabaseEndpoint(direct);
    expect(endpoint.mode).toBe("direct");
    expect(endpoint.hostname).toBe(`db.${PRODUCTION_PROJECT_REF}.supabase.co`);
  });

  it("accepts Supavisor pooler with project-qualified username", () => {
    const url = `postgresql://postgres.${PRODUCTION_PROJECT_REF}:secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
    const endpoint = parseProductionDatabaseEndpoint(url);
    expect(endpoint.mode).toBe("pooler");
    expect(endpoint.username).toBe(`postgres.${PRODUCTION_PROJECT_REF}`);
  });

  it("rejects pooler without project-qualified username", () => {
    const url = `postgresql://postgres:secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
    expect(() => parseProductionDatabaseEndpoint(url)).toThrow(/Supavisor pooler username/);
  });

  it("rejects unrelated hosts even when the ref appears in the password", () => {
    const url = `postgresql://postgres:pw-${PRODUCTION_PROJECT_REF}@evil.example.com:5432/postgres`;
    expect(() => parseProductionDatabaseEndpoint(url)).toThrow(/host must be/);
  });

  it("rejects localhost", () => {
    expect(() => parseProductionDatabaseEndpoint("postgresql://postgres@127.0.0.1/postgres")).toThrow(/localhost/);
  });
});