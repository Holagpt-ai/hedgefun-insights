export const ETF_PRICE_CHART_ID = "price-chart";

export function etfPriceChartPath(symbol: string): string {
  return `/etf/${encodeURIComponent(symbol.toLowerCase())}#${ETF_PRICE_CHART_ID}`;
}
