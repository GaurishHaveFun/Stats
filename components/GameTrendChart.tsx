"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface GameTrendChartProps {
  series: { week: number; opponent: string | null; value: number }[];
  /** Accent color, e.g. "var(--accent-gold)" or "var(--accent-cyan)". */
  color: string;
  format: "percent" | "count" | "number";
}

function formatValue(value: number, format: "percent" | "count" | "number") {
  if (format === "percent") return `${(value * 100).toFixed(1)}%`;
  if (format === "number") return value.toFixed(2);
  return String(value);
}

/** Shortened x-axis label for an opponent name — first word, truncated. */
function abbreviateOpponent(opponent: string | null, week: number) {
  if (!opponent) return `Wk ${week}`;
  const firstWord = opponent.split(" ")[0];
  return firstWord.length > 8 ? `${firstWord.slice(0, 7)}…` : firstWord;
}

const GRADIENT_ID = "gameTrendAreaGrad";

export default function GameTrendChart({ series, color, format }: GameTrendChartProps) {
  if (series.length < 2) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-[var(--text-muted)]">
        Not enough games for a trend
      </div>
    );
  }

  const mean = series.reduce((sum, point) => sum + point.value, 0) / series.length;
  const values = series.map((point) => point.value);
  const min = Math.min(...values, mean);
  const max = Math.max(...values, mean);
  const pad = (max - min || Math.abs(max) || 1) * 0.15;
  const domain: [number, number] = [min - pad, max + pad];

  const data = series.map((point) => ({
    ...point,
    label: abbreviateOpponent(point.opponent, point.week),
  }));

  // Rotate labels when there are enough games that horizontal ticks would overlap.
  const rotateLabels = data.length > 8;

  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 12, right: 44, bottom: rotateLabels ? 24 : 4, left: -8 }}
        >
          <defs>
            <linearGradient id={GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="var(--grid)" vertical={false} />

          <XAxis
            dataKey="label"
            tick={{ fontSize: 10.5, fill: "var(--text-muted)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            interval={0}
            angle={rotateLabels ? -35 : 0}
            textAnchor={rotateLabels ? "end" : "middle"}
            height={rotateLabels ? 32 : 20}
          />
          <YAxis
            domain={domain}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(v: number) => formatValue(v, format)}
          />

          <ReferenceLine
            y={mean}
            stroke="var(--text-muted)"
            strokeWidth={1}
            strokeDasharray="3 4"
            label={{
              value: `avg ${formatValue(mean, format)}`,
              position: "right",
              fontSize: 10,
              fill: "var(--text-muted)",
            }}
          />

          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
            labelStyle={{ color: "var(--foreground)" }}
            labelFormatter={(_, payload) => {
              const point = payload?.[0]?.payload as
                | { week: number; opponent: string | null }
                | undefined;
              if (!point) return "";
              return `Wk ${point.week}${point.opponent ? ` vs ${point.opponent}` : ""}`;
            }}
            formatter={(value) => [formatValue(Number(value), format), "Value"]}
          />

          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.25}
            fill={`url(#${GRADIENT_ID})`}
            dot={{ r: 3, fill: color, stroke: "none" }}
            activeDot={{ r: 4.5, fill: color, stroke: "var(--surface)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
