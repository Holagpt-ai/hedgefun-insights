import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSharedBrowserStorage,
  resetSharedBrowserStorageForTests,
} from "@/lib/storage/safeBrowserStorage";
import { resolveSupabaseAuthStorage } from "@/lib/storage/supabaseAuthStorage";

function installThrowingLocalStorage(
  mode: "getter" | "getItem" | "setItem" | "removeItem" | "unavailable",
): void {
  if (mode === "getter" || mode === "unavailable") {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    return;
  }

  const backing = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem(key: string) {
        if (mode === "getItem") throw new DOMException("blocked", "SecurityError");
        return backing.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (mode === "setItem") throw new DOMException("blocked", "SecurityError");
        backing.set(key, value);
      },
      removeItem(key: string) {
        if (mode === "removeItem") throw new DOMException("blocked", "SecurityError");
        backing.delete(key);
      },
      clear() {
        backing.clear();
      },
    },
  });
}

describe("safeBrowserStorage", () => {
  beforeEach(() => {
    resetSharedBrowserStorageForTests();
  });

  afterEach(() => {
    resetSharedBrowserStorageForTests();
    vi.restoreAllMocks();
  });

  it("reads and writes with normal localStorage", () => {
    const storage = getSharedBrowserStorage();
    storage.setItem("k", "v");
    expect(storage.getItem("k")).toBe("v");
    storage.removeItem("k");
    expect(storage.getItem("k")).toBeNull();
  });

  it.each(["getter", "getItem", "setItem", "removeItem"] as const)(
    "falls back to memory when localStorage throws on %s",
    (mode) => {
      installThrowingLocalStorage(mode);
      const storage = getSharedBrowserStorage();
      if (mode === "getter") {
        expect(storage.persistentAvailable).toBe(false);
      } else if (mode === "getItem") {
        expect(storage.getItem("probe")).toBeNull();
        expect(storage.persistentAvailable).toBe(false);
      } else if (mode === "setItem") {
        storage.setItem("theme", "dark");
        expect(storage.persistentAvailable).toBe(false);
      } else {
        storage.setItem("theme", "dark");
        storage.removeItem("theme");
        expect(storage.persistentAvailable).toBe(false);
      }
      storage.setItem("theme", "dark");
      expect(storage.getItem("theme")).toBe("dark");
      storage.removeItem("theme");
      expect(storage.getItem("theme")).toBeNull();
    },
  );

  it("does not resurrect memory cache when native storage removed the key", () => {
    const backing = new Map<string, string>([["sb-session", "token-from-tab-a"]]);
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem(key: string) {
          return backing.get(key) ?? null;
        },
        setItem(key: string, value: string) {
          backing.set(key, value);
        },
        removeItem(key: string) {
          backing.delete(key);
        },
        clear() {
          backing.clear();
        },
      },
    });

    const storage = getSharedBrowserStorage();
    expect(storage.getItem("sb-session")).toBe("token-from-tab-a");
    backing.delete("sb-session");
    expect(storage.getItem("sb-session")).toBeNull();
  });

  it("switches to memory after persistent setItem begins failing", () => {
    let failWrites = false;
    const backing = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem(key: string) {
          return backing.get(key) ?? null;
        },
        setItem(key: string, value: string) {
          if (failWrites) throw new DOMException("quota", "QuotaExceededError");
          backing.set(key, value);
        },
        removeItem(key: string) {
          backing.delete(key);
        },
        clear() {
          backing.clear();
        },
      },
    });

    const storage = getSharedBrowserStorage();
    storage.setItem("a", "1");
    expect(storage.getItem("a")).toBe("1");
    failWrites = true;
    storage.setItem("b", "2");
    expect(storage.getItem("b")).toBe("2");
    expect(storage.persistentAvailable).toBe(false);
  });
});

describe("resolveSupabaseAuthStorage", () => {
  beforeEach(() => {
    resetSharedBrowserStorageForTests();
  });

  afterEach(() => {
    resetSharedBrowserStorageForTests();
  });

  it("returns resilient storage on public origin (not preview broker)", () => {
    const authStorage = resolveSupabaseAuthStorage();
    expect(authStorage).toBeDefined();
    authStorage!.setItem("sb-test", "token");
    expect(authStorage!.getItem("sb-test")).toBe("token");
    authStorage!.removeItem("sb-test");
    expect(authStorage!.getItem("sb-test")).toBeNull();
  });

  it("does not fabricate a session when storage is blocked", () => {
    installThrowingLocalStorage("getter");
    const authStorage = resolveSupabaseAuthStorage();
    expect(authStorage?.getItem("sb-access-token")).toBeNull();
    authStorage?.setItem("sb-access-token", "abc");
    expect(authStorage?.getItem("sb-access-token")).toBe("abc");
    authStorage?.removeItem("sb-access-token");
    expect(authStorage?.getItem("sb-access-token")).toBeNull();
  });
});