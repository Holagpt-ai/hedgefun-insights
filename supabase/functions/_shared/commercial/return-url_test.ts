import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sanitizeCommercialReturnUrl } from "./return-url.ts";

Deno.test("rejects unsafe return URLs", () => {
  assertEquals(
    sanitizeCommercialReturnUrl("https://evil.example/steal", "https://stocksist.com/account"),
    null,
  );
  assertEquals(
    sanitizeCommercialReturnUrl("http://stocksist.com/insecure", "https://stocksist.com/account"),
    null,
  );
});

Deno.test("allows approved stocksist destinations", () => {
  const url = sanitizeCommercialReturnUrl(
    "https://www.stocksist.com/account/billing",
    "https://stocksist.com/account",
  );
  assertEquals(url, "https://www.stocksist.com/account/billing");
});