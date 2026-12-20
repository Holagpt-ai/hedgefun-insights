import type { ChartAggregateRequest } from "@/lib/stock-chart/chart-ranges";
import type { ChartIntervalId } from "./types";

export function intervalFromAggregateRequest(request: Pick<ChartAggregateRequest, "multiplier" | "timespan">): ChartIntervalId {
  if (request.timespan === "minute") {
    if (request.multiplier <= 1) return "1m";
    if (request.multiplier <= 5) return "5m";
    if (request.multiplier <= 15) return "15m";
    return "30m";
  }
  if (request.timespan === "hour") return "1h";
  return "1d";
}

export function intervalSupportsExtendedHours(interval: ChartIntervalId): boolean {
  return interval !== "1d";
}

export function intervalLabel(interval: ChartIntervalId, lang: "en" | "es"): string {
  const labels: Record<ChartIntervalId, { en: string; es: string }> = {
    "1m": { en: "1 minute", es: "1 minuto" },
    "5m": { en: "5 minutes", es: "5 minutos" },
    "15m": { en: "15 minutes", es: "15 minutos" },
    "30m": { en: "30 minutes", es: "30 minutos" },
    "1h": { en: "1 hour", es: "1 hora" },
    "1d": { en: "Daily", es: "Diario" },
  };
  return labels[interval][lang];
}
