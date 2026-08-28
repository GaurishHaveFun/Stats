"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import CrosstabQuadrant, { type CrosstabQuadrantProps } from "@/components/CrosstabQuadrant";

export interface EvidenceBar {
  label: string;
  value: number;
  /** Optional sample size shown in the tooltip. */
  n?: number;
  /** Per-bar fill override (e.g. a specific bucket's color, or "url(#id)" for a gradient). Falls back to barColor. */
  color?: string;
  /** Render this bar as a muted dashed outline instead of a solid fill (e.g. a "neither" bucket). */
  dashed?: boolean;
}

export interface EvidencePanelProps {
  /** Big number, already formatted (e.g. "68%" or "+0.35"). */
  headlineValue: string;
  headlineCaption: string;
  methodology: string;
  bars: EvidenceBar[];
  barsCaption: string;
  /** How to format bar values in axis/tooltip. */
  format: "percent" | "number";
  baseline?: { label: string; value: string };
  footnote?: string;
  /** Bar fill color for the primary chart. Defaults to var(--series-1). */
  barColor?: string;
  /** Optional dashed horizontal reference line (e.g. the 50% "coin flip" baseline). */
  referenceLine?: { value: number; label: string };
  /** Optional second bar chart below the first, e.g. a cross-tab breakdown. */
  secondary?: {
    caption: string;
    bars: EvidenceBar[];
    format: "percent" | "number";
    note?: string;
    /** When present, rendered alongside the secondary bar chart as a quadrant diagram. */
    quadrant?: CrosstabQuadrantProps;
  };
}

function formatValue(value: number, format: "percent" | "number") {
  return format === "percent"
    ? `${(value * 100).toFixed(0)}%`
    : value.toFixed(1);
}

function MiniBarChart({
  bars,
  format,
  barColor = "var(--series-1)",
  referenceLine,
}: {
  bars: EvidenceBar[];
  format: "percent" | "number";
  barColor?: string;
  referenceLine?: { value: number; label: string };
}) {
  const values = bars.map((b) => b.value);
  const max = values.length ? Math.max(...values, referenceLine?.value ?? 0) : 1;
  const min = values.length ? Math.min(...values, referenceLine?.value ?? 0) : 0;
  const domain: [number, number] =
    format === "percent"
      ? [Math.max(0, min - 0.1), Math.min(1, max + 0.1)]
      : [0, max * 1.15];

  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={bars}
          margin={{ top: 20, right: referenceLine ? 28 : 8, bottom: 0, left: -8 }}
          barCategoryGap="28%"
        >
          <defs>
            <linearGradient id="miniBarWonBothGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--accent-gold)" />
              <stop offset="100%" stopColor="var(--accent-cyan)" />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            domain={domain}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(v: number) => formatValue(v, format)}
          />
          <Tooltip
            cursor={{ fill: "var(--grid)" }}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
            labelStyle={{ color: "var(--foreground)" }}
            formatter={(value) => [
              formatValue(Number(value), format),
              format === "percent" ? "Win rate" : "Mean wins",
            ]}
          />
          {referenceLine ? (
            <ReferenceLine
              y={referenceLine.value}
              stroke="var(--text-muted)"
              strokeWidth={1}
              strokeDasharray="3 4"
              label={{
                value: referenceLine.label,
                position: "right",
                fontSize: 10,
                fill: "var(--text-muted)",
              }}
            />
          ) : null}
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="value"
              position="top"
              formatter={(value: unknown) => formatValue(Number(value), format)}
              style={{ fontSize: 11, fontWeight: 600, fill: "var(--foreground)" }}
            />
            {bars.map((bar) => (
              <Cell
                key={bar.label}
                fill={bar.dashed ? "var(--surface-2)" : (bar.color ?? barColor)}
                stroke={bar.dashed ? "var(--text-muted)" : undefined}
                strokeDasharray={bar.dashed ? "3 3" : undefined}
                strokeWidth={bar.dashed ? 1 : undefined}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function EvidencePanel({
  headlineValue,
  headlineCaption,
  methodology,
  bars,
  barsCaption,
  format,
  baseline,
  footnote,
  barColor,
  referenceLine,
  secondary,
}: EvidencePanelProps) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
        Backtest evidence
      </div>

      <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <div className="text-4xl font-semibold tabular-nums text-[var(--foreground)]">
            {headlineValue}
          </div>
          <div className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
            {headlineCaption}
          </div>
        </div>
        {baseline ? (
          <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <div className="text-lg font-semibold tabular-nums text-[var(--text-secondary)]">
              {baseline.value}
            </div>
            <div className="text-xs text-[var(--text-muted)]">{baseline.label}</div>
          </div>
        ) : null}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {methodology}
      </p>

      {bars.length > 0 ? (
        <div className="mt-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            {barsCaption}
          </div>
          <div className="mt-2">
            <MiniBarChart
              bars={bars}
              format={format}
              barColor={barColor}
              referenceLine={referenceLine}
            />
          </div>
        </div>
      ) : null}

      {secondary && secondary.bars.length > 0 ? (
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            {secondary.caption}
          </div>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row">
            <div className={secondary.quadrant ? "min-w-0 sm:w-[55%]" : "w-full"}>
              <MiniBarChart bars={secondary.bars} format={secondary.format} />
            </div>
            {secondary.quadrant ? (
              <div className="min-w-0 sm:w-[45%]">
                <CrosstabQuadrant {...secondary.quadrant} />
              </div>
            ) : null}
          </div>
          {secondary.note ? (
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">{secondary.note}</p>
          ) : null}
        </div>
      ) : null}

      {footnote ? (
        <p className="mt-3 text-[11px] text-[var(--text-muted)]">{footnote}</p>
      ) : null}
    </div>
  );
}
