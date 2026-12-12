/**
 * Resilient browser persistent storage with in-memory fallback.
 * When the browser blocks storage (privacy mode, third-party embedding, SecurityError),
 * session/theme/locale preferences may not survive a full page reload.
 */

export interface BrowserStorageAdapter {
  readonly persistentAvailable: boolean;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

function createMemoryBacking(): Map<string, string> {
  return new Map<string, string>();
}

function resolveNativeLocalStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const ls = window.localStorage;
    const probe = "__stocksist_storage_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

class ResilientBrowserStorage implements BrowserStorageAdapter {
  private readonly memory = createMemoryBacking();
  private native: Storage | null;
  private persistentBroken: boolean;

  constructor(native: Storage | null) {
    this.native = native;
    this.persistentBroken = native === null;
  }

  get persistentAvailable(): boolean {
    return !this.persistentBroken && this.native !== null;
  }

  getItem(key: string): string | null {
    if (!this.persistentBroken && this.native) {
      try {
        const value = this.native.getItem(key);
        if (value === null) {
          this.memory.delete(key);
          return null;
        }
        this.memory.set(key, value);
        return value;
      } catch {
        this.persistentBroken = true;
      }
    }
    return this.memory.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.memory.set(key, value);
    if (!this.persistentBroken && this.native) {
      try {
        this.native.setItem(key, value);
      } catch {
        this.persistentBroken = true;
      }
    }
  }

  removeItem(key: string): void {
    this.memory.delete(key);
    if (!this.persistentBroken && this.native) {
      try {
        this.native.removeItem(key);
      } catch {
        this.persistentBroken = true;
      }
    }
  }

  clear(): void {
    this.memory.clear();
    if (!this.persistentBroken && this.native) {
      try {
        this.native.clear();
      } catch {
        this.persistentBroken = true;
      }
    }
  }
}

let sharedInstance: ResilientBrowserStorage | null = null;

/** One process-wide adapter so auth, theme, and locale share fallback state when storage is blocked. */
export function getSharedBrowserStorage(): BrowserStorageAdapter {
  if (!sharedInstance) {
    sharedInstance = new ResilientBrowserStorage(resolveNativeLocalStorage());
  }
  return sharedInstance;
}

/** Test-only reset (Vitest). */
export function resetSharedBrowserStorageForTests(): void {
  sharedInstance = null;
}