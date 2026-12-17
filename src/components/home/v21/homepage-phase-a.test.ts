import { describe, expect, it } from "vitest";
import { applyVolumeFilter } from "./MarketMoversV21";
import { HOMEPAGE_AI_ENABLED } from "./AiAnswerPanel";
import { HOMEPAGE_AI_MODELS, canPickHomepageModel, heatmapPreviewPosition, homepageModelForPlan } from "./homepage-ai-models";

describe("Homepage Phase A owner gates", () => {
  const rows = [{ volume: null }, { volume: 0 }, { volume: 99999 }, { volume: 100000 }, { volume: 999999 }, { volume: 1000000 }];
  it("keeps every row for any volume", () => expect(applyVolumeFilter(rows, 0)).toEqual(rows));
  it("includes 100K and greater volumes", () => expect(applyVolumeFilter(rows, 100000)).toEqual(rows.slice(3)));
  it("includes 1M and greater volumes", () => expect(applyVolumeFilter(rows, 1000000)).toEqual(rows.slice(5)));
  it("keeps homepage AI disabled pending separate approval", () => expect(HOMEPAGE_AI_ENABLED).toBe(false));
  it("offers only the quick model without a paid plan", () => {
    for (const plan of [null, undefined, "", "free", "nope"]) expect(HOMEPAGE_AI_MODELS.filter((m) => canPickHomepageModel(m.minPlan, plan)).map((m) => m.id)).toEqual(["fast"]);
  });
  it("locks the deep model for Pro and opens it for Unlimited and admin", () => {
    expect(HOMEPAGE_AI_MODELS.filter((m) => canPickHomepageModel(m.minPlan, "pro")).map((m) => m.id)).toEqual(["fast", "standard"]);
    for (const plan of ["unlimited", "admin"]) expect(HOMEPAGE_AI_MODELS.every((m) => canPickHomepageModel(m.minPlan, plan))).toBe(true);
  });
  it("never sends a locked or unknown model", () => {
    expect(homepageModelForPlan("deep", "free")).toBe("fast");
    expect(homepageModelForPlan("deep", "pro")).toBe("fast");
    expect(homepageModelForPlan("standard", "pro")).toBe("standard");
    expect(homepageModelForPlan("claude-opus", "admin")).toBe("fast");
  });
  it("keeps the heatmap preview inside the map", () => {
    expect(heatmapPreviewPosition({ x: 100, y: 20, width: 80, height: 60 }, 800, 364)).toEqual({ left: 20, top: 84 });
    expect(heatmapPreviewPosition({ x: 760, y: 300, width: 40, height: 60 }, 800, 364)).toEqual({ left: 560, bottom: 68 });
    expect(heatmapPreviewPosition({ x: 0, y: 100, width: 30, height: 200 }, 800, 364)).toEqual({ left: 0, bottom: 0 });
  });
});
