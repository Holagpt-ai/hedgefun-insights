/**
 * Compatibility export. Production charts now render through StocksistChart.
 * Existing callers keep this module path and OHLCVData alias.
 */
export type { OHLCVData } from "@/lib/chart/types";
export { default } from "./StocksistChart";
