import { useEffect, useRef } from "react";
import { CurveChart, SparklineChart, type CurveSeries } from "@tradecanvas/chart";

function currentTheme() {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function TradeCanvasSparkline({ values, positive, label }: {
  values: number[];
  positive: boolean;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<SparklineChart | null>(null);

  useEffect(() => {
    if (!host.current) return;
    const instance = new SparklineChart(host.current, { data: [], mode: "area" });
    chart.current = instance;
    return () => {
      chart.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => {
    chart.current?.setOptions({
      color: positive ? "#16a34a" : "#dc2626",
      fillColor: positive ? "rgba(22, 163, 74, 0.13)" : "rgba(220, 38, 38, 0.13)",
      showLastPoint: false,
      ariaLabel: label,
    });
    chart.current?.update(values.filter(Number.isFinite));
  }, [values, positive, label]);

  return <div ref={host} className="pointer-events-none h-full w-full" data-testid="tradecanvas-sparkline" />;
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "2-digit", timeZone: "UTC",
});

export function TradeCanvasComparison({ series }: { series: CurveSeries[] }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    const chart = new CurveChart(host.current, {
      series,
      ariaLabel: "Historical price return comparison",
      theme: currentTheme(),
      xFormat: (time) => dateFormat.format(time),
      valueFormat: (value) => `${value.toFixed(2)}%`,
      showPoints: false,
      smooth: false,
      legend: true,
    });
    const observer = new MutationObserver(() => chart.setTheme(currentTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      observer.disconnect();
      chart.destroy();
    };
  }, [series]);

  return <div ref={host} className="h-full w-full" data-testid="tradecanvas-comparison" />;
}
