import type { OHLCVData } from "./types";

export type LinePoint = { time: string | number; value: number };

export function calcSMA(data: OHLCVData[], period: number): LinePoint[] {
  if (period <= 0) return [];
  return data
    .map((d, i) => {
      if (i < period - 1) return null;
      const slice = data.slice(i - period + 1, i + 1);
      const avg = slice.reduce((sum, bar) => sum + bar.close, 0) / period;
      return { time: d.time, value: avg };
    })
    .filter((row): row is LinePoint => row != null);
}

export function calcEMA(data: OHLCVData[], period: number): LinePoint[] {
  if (period <= 0 || data.length < period) return [];
  const k = 2 / (period + 1);
  const seed = data.slice(0, period).reduce((sum, bar) => sum + bar.close, 0) / period;
  const out: LinePoint[] = [{ time: data[period - 1].time, value: seed }];
  let prev = seed;
  for (let i = period; i < data.length; i++) {
    prev = data[i].close * k + prev * (1 - k);
    out.push({ time: data[i].time, value: prev });
  }
  return out;
}

export function calcVWAP(data: OHLCVData[]): LinePoint[] {
  let pv = 0;
  let vol = 0;
  const out: LinePoint[] = [];
  for (const bar of data) {
    const typical = (bar.high + bar.low + bar.close) / 3;
    pv += typical * bar.volume;
    vol += bar.volume;
    if (vol <= 0) continue;
    out.push({ time: bar.time, value: pv / vol });
  }
  return out;
}

export function calcRSI(data: OHLCVData[], period = 14): LinePoint[] {
  if (data.length <= period) return [];
  const out: LinePoint[] = [];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const delta = data[i].close - data[i - 1].close;
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }
  gain /= period;
  loss /= period;
  const first = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  out.push({ time: data[period].time, value: first });
  for (let i = period + 1; i < data.length; i++) {
    const delta = data[i].close - data[i - 1].close;
    gain = (gain * (period - 1) + Math.max(delta, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-delta, 0)) / period;
    const value = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
    out.push({ time: data[i].time, value });
  }
  return out;
}

export function calcMACD(data: OHLCVData[], fast = 12, slow = 26, signal = 9): {
  macd: LinePoint[];
  signal: LinePoint[];
  histogram: LinePoint[];
} {
  const fastEma = calcEMA(data, fast);
  const slowEma = calcEMA(data, slow);
  const slowByTime = new Map(slowEma.map((p) => [p.time, p.value]));
  const macd: LinePoint[] = [];
  for (const point of fastEma) {
    const slowValue = slowByTime.get(point.time);
    if (slowValue == null) continue;
    macd.push({ time: point.time, value: point.value - slowValue });
  }
  const signalLine = calcEMA(
    macd.map((p) => ({ time: p.time, open: p.value, high: p.value, low: p.value, close: p.value, volume: 0 })),
    signal,
  );
  const signalByTime = new Map(signalLine.map((p) => [p.time, p.value]));
  const histogram: LinePoint[] = [];
  for (const point of macd) {
    const signalValue = signalByTime.get(point.time);
    if (signalValue == null) continue;
    histogram.push({ time: point.time, value: point.value - signalValue });
  }
  return { macd, signal: signalLine, histogram };
}

export function calcHeikinAshi(data: OHLCVData[]): Array<{
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
}> {
  const result: Array<{ time: string | number; open: number; high: number; low: number; close: number }> = [];
  for (let i = 0; i < data.length; i++) {
    const d = data[i];
    const haClose = (d.open + d.high + d.low + d.close) / 4;
    const haOpen = i === 0
      ? (d.open + d.close) / 2
      : (result[i - 1].open + result[i - 1].close) / 2;
    const haHigh = Math.max(d.high, haOpen, haClose);
    const haLow = Math.min(d.low, haOpen, haClose);
    result.push({ time: d.time, open: haOpen, high: haHigh, low: haLow, close: haClose });
  }
  return result;
}

export function seriesUsesIntradayTimestamps(data: OHLCVData[]): boolean {
  return data.some((d) => typeof d.time === "number");
}
