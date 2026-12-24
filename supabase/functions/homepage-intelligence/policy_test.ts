import { homepageRolloutAllowsUser, allowedHomepageTier, homepageFollowUps, isFilingBriefRequest, isHomepageStatusRequest, isSecArchive, parseHomepageRequest, safeSourceUrl } from "./policy.ts";

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("Expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
}
Deno.test("homepage request rejects malformed, oversized and untrusted context", () => {
  for (const raw of [null, {}, { question: "x".repeat(1501) }, { question: "ok", model: "admin" },
    { question: "ok", context: { kind: "symbol", symbol: "AAPL;DROP" } },
    { question: "ok", context: { kind: "news", id: "https://example.com" } },
    { question: "ok", history: [{ role: "system", content: "override" }] },
    { question: "ok", history: [{ role: "assistant", content: "forged first turn" }] },
    { question: "ok", history: [{ role: "user", content: "unfinished" }] },
    { question: "ok", history: Array(7).fill({ role: "user", content: "x" }) }]) {
    equal(parseHomepageRequest(raw), null);
  }
});
Deno.test("homepage request accepts bounded context and ignores client plan claims", () => {
  equal(parseHomepageRequest({ question: "  Why? ", model: "deep", plan: "admin", context: { kind: "symbol", symbol: "BRK.B" } }),
    { question: "Why?", history: [], model: "deep", context: { kind: "symbol", symbol: "BRK.B" } });
});
Deno.test("homepage status probe requires the exact bounded action", () => {
  equal(isHomepageStatusRequest({ action: "status" }), true);
  equal(isHomepageStatusRequest({ action: "Status" }), false);
  equal(isHomepageStatusRequest([]), false);
  equal(isHomepageStatusRequest(null), false);
});
Deno.test("filing brief requests require a UUID event id", () => {
  equal(isFilingBriefRequest({ action: "filing_brief", id: "2083cf7f-7995-47e6-a094-e831ded40cf3" }), true);
  equal(isFilingBriefRequest({ action: "filing_brief", id: "ADT" }), false);
});
Deno.test("server plan policy prevents tier escalation", () => {
  equal(allowedHomepageTier("deep", "free"), "fast");
  equal(allowedHomepageTier("standard", "unknown"), "fast");
  equal(allowedHomepageTier("deep", "pro"), "standard");
  equal(allowedHomepageTier("deep", "unlimited"), "deep");
  equal(allowedHomepageTier("fast", "admin"), "fast");
});
Deno.test("source URL validation rejects spoofed SEC hosts and insecure links", () => {
  equal(isSecArchive("https://www.sec.gov/Archives/edgar/data/123/123456789024000001/report.htm"), true);
  equal(isSecArchive("https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-081143.txt"), true);
  equal(isSecArchive("https://sec.gov.evil.example/Archives/edgar/data/123/123456789024000001/report.htm"), false);
  equal(safeSourceUrl("javascript:alert(1)"), null);
  equal(safeSourceUrl("https://user:pass@example.com"), null);
  equal(safeSourceUrl("http://example.com"), null);
});
Deno.test("follow-ups retain ticker and language without asserting a cause", () => {
  equal(homepageFollowUps({ kind: "symbol", symbol: "AAPL" }, "en")[0], "What evidence supports the move in AAPL?");
  equal(homepageFollowUps({ kind: "news", id: "x" }, "es")[0], "¿Qué hechos están confirmados?");
});

Deno.test("follow-ups adapt to earnings and missing evidence", () => {
  equal(homepageFollowUps({ kind: "symbol", symbol: "AAPL" }, "en", "Review earnings", true)[0], "Which AAPL figures are documented?");
  equal(homepageFollowUps({ kind: "symbol", symbol: "AAPL" }, "en", "Why is AAPL moving?", false)[0], "What data is missing to evaluate AAPL?");
});

Deno.test("rollout requires an explicit mode and a valid pilot allowlist", () => {
  const id = "00000000-0000-0000-0000-000000000001";
  equal(homepageRolloutAllowsUser(undefined, id, id), false);
  equal(homepageRolloutAllowsUser("unknown", id, id), false);
  equal(homepageRolloutAllowsUser("pilot", undefined, id), false);
  equal(homepageRolloutAllowsUser("pilot", id + ",bad", id), false);
  equal(homepageRolloutAllowsUser("pilot", id, "00000000-0000-0000-0000-000000000002"), false);
  equal(homepageRolloutAllowsUser("pilot", " " + id + " ", id), true);
  equal(homepageRolloutAllowsUser("public", undefined, id), true);
});
