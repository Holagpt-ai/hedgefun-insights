/** Verified free float turnover = compatible session volume / free float shares. */

export function computeFloatTurnover(
  sessionVolume: number | null | undefined,
  floatShares: number | null | undefined,
): number | null {
  const vol = typeof sessionVolume === "number" && Number.isFinite(sessionVolume) && sessionVolume > 0
    ? sessionVolume
    : null;
  const fl = typeof floatShares === "number" && Number.isFinite(floatShares) && floatShares > 0
    ? floatShares
    : null;
  if (vol == null || fl == null) return null;
  const ratio = vol / fl;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}