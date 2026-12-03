import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { streamTerminalSseLines } from "./stream-terminal.ts";

Deno.test("streamTerminalSseLines covers success, continuation failure, and incomplete turn", () => {
  assertEquals(streamTerminalSseLines(true, false), ["data: [DONE]\n\n"]);
  const fail = streamTerminalSseLines(false, true)[0] ?? "";
  assertEquals(fail.includes("AI service error"), true);
  const incomplete = streamTerminalSseLines(false, false)[0] ?? "";
  assertEquals(incomplete.includes("incomplete_response"), true);
});