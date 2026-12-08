import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { isPennyContinuationPublishSessionKind } from "./penny-continuation-publish-session.ts";

Deno.test("penny publish session — accepts canonical regular RTH (market)", () => {
  assertEquals(isPennyContinuationPublishSessionKind("market"), true);
});

Deno.test("penny publish session — rejects legacy regular label and extended sessions", () => {
  assertEquals(isPennyContinuationPublishSessionKind("regular"), false);
  assertEquals(isPennyContinuationPublishSessionKind("pre-market"), false);
  assertEquals(isPennyContinuationPublishSessionKind("after-hours"), false);
  assertEquals(isPennyContinuationPublishSessionKind("closed"), false);
  assertEquals(isPennyContinuationPublishSessionKind("overnight"), false);
  assertEquals(isPennyContinuationPublishSessionKind(""), false);
});