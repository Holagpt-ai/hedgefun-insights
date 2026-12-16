import { ANALYSIS_DEPTH_OPTIONS } from "@/config/ai-analyst-presets.config";

/**
 * Homepage composer model choices. Derived from the shared AI Analyst definitions so the
 * homepage never lists a model the server does not know. Edit the shared list, or the
 * filter below, to change what the homepage offers.
 *
 * The lock shown here is presentation only: the chat function resolves the real model from
 * the signed-in plan, so a forged choice is downgraded server-side. Availability of a model
 * says nothing about whether homepage AI is on; that stays with HOMEPAGE_AI_ENABLED.
 */
export type HomepageAiModelId = (typeof ANALYSIS_DEPTH_OPTIONS)[number]["value"];
export type HomepageAiModelPlan = (typeof ANALYSIS_DEPTH_OPTIONS)[number]["minPlan"];
export type HomepageAiModel = { id: HomepageAiModelId; minPlan: HomepageAiModelPlan };

export const HOMEPAGE_AI_MODELS: readonly HomepageAiModel[] = ANALYSIS_DEPTH_OPTIONS.map((option) => ({ id: option.value, minPlan: option.minPlan }));
export const HOMEPAGE_AI_DEFAULT_MODEL: HomepageAiModelId = "fast";

/** Mirrors the AI Analyst rule. Unknown or missing plans are treated as free. */
export function canPickHomepageModel(minPlan: HomepageAiModelPlan, plan?: string | null): boolean {
  const current = (plan ?? "").trim().toLowerCase();
  if (minPlan === "free") return true;
  if (minPlan === "pro") return current === "pro" || current === "unlimited" || current === "admin";
  if (minPlan === "unlimited") return current === "unlimited" || current === "admin";
  return false;
}

/** The model actually shown as selected and sent: a locked or unknown choice falls back to the default. */
export function homepageModelForPlan(selected: string, plan?: string | null): HomepageAiModelId {
  const model = HOMEPAGE_AI_MODELS.find((item) => item.id === selected);
  return model && canPickHomepageModel(model.minPlan, plan) ? model.id : HOMEPAGE_AI_DEFAULT_MODEL;
}

export type HeatmapTileBox = { x: number; y: number; width: number; height: number };
export const HEATMAP_PREVIEW_WIDTH = 240;
export const HEATMAP_PREVIEW_HEIGHT = 210;

/** Keeps the heatmap preview card inside the map: below the tile, else above it, else pinned to the bottom edge. */
export function heatmapPreviewPosition(tile: HeatmapTileBox, mapWidth: number, mapHeight: number): { left: number; top?: number; bottom?: number } {
  const left = Math.max(0, Math.min(tile.x + tile.width / 2 - HEATMAP_PREVIEW_WIDTH / 2, mapWidth - HEATMAP_PREVIEW_WIDTH));
  if (tile.y + tile.height + 4 + HEATMAP_PREVIEW_HEIGHT <= mapHeight) return { left, top: tile.y + tile.height + 4 };
  if (tile.y - 4 - HEATMAP_PREVIEW_HEIGHT >= 0) return { left, bottom: mapHeight - tile.y + 4 };
  return { left, bottom: 0 };
}
