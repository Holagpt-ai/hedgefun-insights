import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  classifyIrEarningsDisposition,
  classifyIrEarningsDispositionFromFields,
} from "./ir-announcement-semantics.ts";
import { resolveDistributionEarningsDisposition } from "./earnings-distribution-semantics.ts";

const BASE_EVENT = {
  eventType: "EARNINGS" as const,
  title: "",
  announcementSummary: null as string | null,
  summary: null as string | null,
  scheduledDate: null as string | null,
  scheduledStartAt: null as string | null,
  announcementAt: null as string | null,
  sourcePublishedAt: null as string | null,
};

Deno.test("Assignment 3 — forward-looking to report is schedule only", () => {
  const title = "Acme Corp to report fourth quarter results";
  assertEquals(classifyIrEarningsDisposition(title), "schedule_announced");
});

Deno.test("Assignment 3 — forward-looking to announce financial results is schedule", () => {
  const title = "Acme Corp to announce quarterly financial results";
  assertEquals(classifyIrEarningsDisposition(title), "schedule_announced");
});

Deno.test("Assignment 3 — will report earnings is schedule", () => {
  assertEquals(
    classifyIrEarningsDisposition("Acme Corp will report earnings"),
    "schedule_announced",
  );
});

Deno.test("Assignment 3 — reports fourth quarter results is reported earnings", () => {
  assertEquals(
    classifyIrEarningsDisposition("Acme Corp reports fourth quarter results"),
    "results_reported",
  );
});

Deno.test("Assignment 3 — metadata results_reported yields to explicit schedule title", () => {
  const disposition = resolveDistributionEarningsDisposition(
    {
      ...BASE_EVENT,
      title: "Acme Corp to report fourth quarter results on March 5",
      scheduledDate: "2026-03-05",
    },
    { earnings_disposition: "results_reported" },
  );
  assertEquals(disposition, "schedule_announced");
});

Deno.test("Assignment 3 — reported title stays results with future call in body", () => {
  const disposition = resolveDistributionEarningsDisposition(
    {
      ...BASE_EVENT,
      title: "Acme Corp reports fourth quarter results",
      summary: "Management will host an earnings call next week.",
      scheduledDate: "2026-03-12",
      announcementAt: "2026-03-01T21:00:00.000Z",
      sourcePublishedAt: "2026-03-01T21:00:00.000Z",
    },
    { earnings_disposition: "results_reported" },
  );
  assertEquals(disposition, "results_reported");
});