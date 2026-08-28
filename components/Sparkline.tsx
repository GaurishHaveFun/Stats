"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

interface SparklineProps {
  data: number[];
  /** Lower is better for this metric — flips the accent hue. */
  inverted?: boolean;
  height?: number;
  ariaLabel?: string;
  /** Explicit stroke color (e.g. a CSS var). Overrides the inverted default. */
  color?: string;
}

/** Thin trend line: no axes, no gridlines, no legend. */
export default function Sparkline({
  data,
  inverted = false,
  height = 44,
  ariaLabel,
  color,
}: SparklineProps) {
  if (data.length < 2) {
    return (
      <div
        className="flex items-center text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        Not enough games for a trend
      </div>
    );
  }

  const chartData = data.map((value, index) => ({ index, value }));
  const stroke = color ?? (inverted ? "var(--series-2)" : "var(--series-1)");
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = (max - min || Math.abs(max) || 1) * 0.15;

  return (
    <div style={{ height }} role="img" aria-label={ariaLabel ?? "Trend sparkline"}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
          <YAxis hide domain={[min - pad, max + pad]} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
