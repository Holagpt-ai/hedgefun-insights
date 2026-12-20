import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import type { OHLCVData } from "@/lib/chart/types";

export function AccessibleBarTable({
  data,
  lang = "en",
}: {
  data: OHLCVData[];
  lang?: VisualIntelligenceLang;
}) {
  const copy = visualIntelligenceCopy[lang];
  const rows = data.slice(-40);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-muted-foreground">{copy.accessibleTable}</summary>
      <div className="mt-2 max-h-48 overflow-auto">
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Open</th>
              <th scope="col">High</th>
              <th scope="col">Low</th>
              <th scope="col">Close</th>
              <th scope="col">{copy.volume}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((bar) => (
              <tr key={String(bar.time)}>
                <td>{String(bar.time)}</td>
                <td>{bar.open}</td>
                <td>{bar.high}</td>
                <td>{bar.low}</td>
                <td>{bar.close}</td>
                <td>{bar.volume}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
