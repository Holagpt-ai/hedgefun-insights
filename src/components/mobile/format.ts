/** Display-only formatting. Underlying values are never rounded or altered. */
export function formatPrice(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const digits = Math.abs(value) < 1 ? 4 : 2;
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}%`;
}

export function formatCompact(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** "HH:MM:SS" countdown from the market clock, shortened to "1h 35m". */
export function formatCountdownShort(countdown: string): string {
  const [h, m] = countdown.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return countdown;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
