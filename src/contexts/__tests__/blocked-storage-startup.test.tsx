import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { resetSharedBrowserStorageForTests } from "@/lib/storage/safeBrowserStorage";

describe("application bootstrap with blocked storage", () => {
  beforeEach(() => {
    resetSharedBrowserStorageForTests();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
  });

  afterEach(() => {
    resetSharedBrowserStorageForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("ThemeProvider mounts with safe default theme", () => {
    expect(() =>
      render(
        <ThemeProvider>
          <span data-testid="child" />
        </ThemeProvider>,
      ),
    ).not.toThrow();
  });

  it("LanguageProvider mounts with safe default language", () => {
    expect(() =>
      render(
        <LanguageProvider>
          <span data-testid="child" />
        </LanguageProvider>,
      ),
    ).not.toThrow();
  });
});