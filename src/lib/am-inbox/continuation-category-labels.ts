import type { ContinuationCategory } from "@/config/continuation.config";

const CONTINUATION_CATEGORY_LABELS: Record<ContinuationCategory, string> = {
  POWER_HOUR_MOMENTUM: "Power-Hour Momentum",
  STRONG_CLOSE_NEAR_HOD: "Strong Close Near HOD",
  AFTER_HOURS_CONTINUATION: "After-Hours Continuation",
  DAY_TWO_WATCH: "Day-Two Watch",
};

export function formatContinuationCategoryLabel(
  category: string | null | undefined,
): string {
  if (!category) return "Continuation";
  if (category in CONTINUATION_CATEGORY_LABELS) {
    return CONTINUATION_CATEGORY_LABELS[category as ContinuationCategory];
  }
  return category
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}