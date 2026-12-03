import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validateChatMessages } from "./request-validation.ts";

Deno.test("validateChatMessages rejects empty and malformed bodies", () => {
  assertEquals(validateChatMessages(undefined).ok, false);
  assertEquals(validateChatMessages([]).ok, false);
  assertEquals(validateChatMessages([{ role: "user" }]).ok, false);
  const ok = validateChatMessages([{ role: "user", content: "MRVL?" }]);
  assertEquals(ok.ok, true);
  if (ok.ok) assertEquals(ok.messages.length, 1);
});