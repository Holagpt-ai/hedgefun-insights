import { ResponsiveContainer, Treemap } from "recharts";
import { formatPct } from "../format";

export type MapStock = { symbol: string; change_percent: number | null; market_cap: number };

/** Same colour steps as the desktop heatmap. */
export function heatFill(change: number | null) {
  if (change === null) return "#e5e7eb";
  return change >= 0 ? (change > 2 ? "#9aca89" : "#d8edcc") : (change < -2 ? "#e6a2ac" : "#f1cbd2");
}

export default function MobileTreemap({ stocks, onSelect }: { stocks: MapStock[]; onSelect: (symbol: string) => void }) {
  const data = stocks.map((row) => ({ name: row.symbol, size: row.market_cap, change: row.change_percent }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <Treemap data={data} dataKey="size" isAnimationActive={false} content={(props) => {
        const { x, y, width, height, depth, name, change } = props as unknown as { x: number; y: number; width: number; height: number; depth: number; name: string; change: number | null };
        if (!depth) return <g />;
        const label = `${name} ${formatPct(change)}`;
        return (
          <g role="button" tabIndex={0} aria-label={label} onClick={() => onSelect(name)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(name); } }}>
            <title>{label}</title>
            <rect x={x + 1} y={y + 1} width={Math.max(0, width - 2)} height={Math.max(0, height - 2)} rx={4} fill={heatFill(change)} />
            {width > 34 && height > 20 && <text x={x + width / 2} y={y + height / 2 + (height > 40 ? -2 : 4)} textAnchor="middle" fill="#0e1a2b" fontSize={width > 70 ? 14 : 11} fontWeight={700}>{name}</text>}
            {width > 46 && height > 40 && <text x={x + width / 2} y={y + height / 2 + 14} textAnchor="middle" fill="#0e1a2b" fontSize={11}>{formatPct(change)}</text>}
          </g>
        );
      }} />
    </ResponsiveContainer>
  );
}
