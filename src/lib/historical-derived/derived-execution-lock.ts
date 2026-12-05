import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { homedir } from "node:os";
import { join } from "node:path";

export interface DerivedExecutionLock {
  path: string;
  ownerId: string;
  release: () => void;
}

function defaultLockPath(name: string, env: NodeJS.Dict<string> = process.env): string {
  const explicit = (env.HISTORICAL_DERIVED_LOCK_DIR ?? "").trim();
  const root = explicit || join(homedir(), "AppData", "Local", "Stocksist", "historical-derived");
  return join(root, `${name}.lock`);
}

export function acquireDerivedExecutionLock(input: {
  name: string;
  ownerId: string;
  env?: NodeJS.Dict<string>;
}): DerivedExecutionLock | { conflict: true; path: string; holder: string | null } {
  const path = defaultLockPath(input.name, input.env);
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path)) {
    let holder: string | null = null;
    try {
      holder = readFileSync(path, "utf8").trim() || null;
    } catch {
      holder = null;
    }
    return { conflict: true, path, holder };
  }
  writeFileSync(path, input.ownerId, { encoding: "utf8", flag: "wx" });
  return {
    path,
    ownerId: input.ownerId,
    release: () => {
      try {
        if (existsSync(path)) {
          const current = readFileSync(path, "utf8").trim();
          if (current === input.ownerId) unlinkSync(path);
        }
      } catch {
        // Best-effort lock release.
      }
    },
  };
}

/** Stale-lock probe — read holder without mutating. */
export function readDerivedExecutionLockHolder(path: string): string | null {
  if (!existsSync(path)) return null;
  try {
    return readFileSync(path, "utf8").trim() || null;
  } catch {
    return null;
  }
}

export function defaultDerivedStatePath(name: string, env: NodeJS.Dict<string> = process.env): string {
  const explicit = (env.HISTORICAL_DERIVED_STATE_DIR ?? "").trim();
  const root = explicit || join(homedir(), "AppData", "Local", "Stocksist", "historical-derived");
  return join(root, `${name}-state.json`);
}

export function readDerivedExecutionState<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

export function writeDerivedExecutionState(path: string, state: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp`;
  writeFileSync(temp, JSON.stringify(state, null, 2), "utf8");
  const fd = openSync(temp, "r");
  try {
    writeFileSync(path, readFileSync(temp));
  } finally {
    closeSync(fd);
    try {
      unlinkSync(temp);
    } catch {
      // ignore
    }
  }
}