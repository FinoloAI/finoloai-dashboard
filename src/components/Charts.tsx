"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { Point } from "@/lib/api";
import { pct } from "@/lib/format";

// Colors come from CSS tokens (globals.css): categorical slots of the validated
// reference palette, a neutral for benchmarks, and a blue↔gray↔red diverging pair.
export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
export const BENCH_COLOR = "var(--chart-bench)";
const axisTick = { fill: "var(--muted)", fontSize: 12 };

function TooltipBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg tabular">{children}</div>;
}

export function Swatch({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="18" height="8" aria-hidden="true" className="shrink-0">
      <line x1="1" x2="17" y1="4" y2="4" stroke={color} strokeWidth="2.5" strokeDasharray={dashed ? "4 3" : undefined} strokeLinecap="round" />
    </svg>
  );
}

// ------------------------------------------------------------------ sector bars

export function SectorChart({ data }: { data: { sector: string; weight: number }[] }) {
  return (
    <div style={{ height: Math.max(160, data.length * 36) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 52, top: 4, bottom: 4 }} barCategoryGap={6}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="sector" width={150} tick={axisTick} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <TooltipBox>
                  <div className="font-medium text-text">{payload[0].payload.sector}</div>
                  <div className="text-muted">{pct(payload[0].payload.weight)} of portfolio</div>
                </TooltipBox>
              ) : null
            }
          />
          <Bar dataKey="weight" fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="weight" position="right" formatter={(v: unknown) => pct(Number(v))} style={{ fill: "var(--text)", fontSize: 12 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ------------------------------------------------------------------ growth lines

export type LineSeries = { key: string; label: string; points: Point[]; color: string; dashed?: boolean };

export function GrowthChart({ series, height = 300 }: { series: LineSeries[]; height?: number }) {
  const rows = new Map<string, Record<string, number | string>>();
  for (const s of series) {
    for (const p of s.points) {
      const row = rows.get(p.date) ?? { date: p.date };
      row[s.key] = p.value;
      rows.set(p.date, row);
    }
  }
  const data = [...rows.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const tooltip = ({ active, payload, label }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) return null;
    return (
      <TooltipBox>
        <div className="mb-1 font-medium text-text">{String(label)}</div>
        {series.map((s) => {
          const v = payload.find((p) => p.dataKey === s.key)?.value;
          return v == null ? null : (
            <div key={s.key} className="flex items-center gap-2 text-text">
              <Swatch color={s.color} dashed={s.dashed} />
              <span className="text-muted">{s.label}</span>
              <span className="ml-auto pl-3">{Number(v).toFixed(1)}</span>
            </div>
          );
        })}
      </TooltipBox>
    );
  };

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <Swatch color={s.color} dashed={s.dashed} /> {s.label}
          </li>
        ))}
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" tick={axisTick} stroke="var(--border)" minTickGap={48} tickFormatter={(d: string) => d.slice(0, 7)} />
            <YAxis tick={axisTick} stroke="var(--border)" width={44} domain={["auto", "auto"]} />
            <Tooltip content={tooltip} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
            {series.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? "5 4" : undefined}
                dot={false}
                activeDot={{ r: 4, stroke: "var(--surface)", strokeWidth: 2 }}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ correlation

function corrColor(v: number | null): string {
  if (v == null) return "var(--surface-2)";
  const pole = v >= 0 ? "var(--div-pos)" : "var(--div-neg)";
  const share = Math.round(Math.min(1, Math.abs(v)) * 85);
  return `color-mix(in oklab, ${pole} ${share}%, var(--div-mid))`;
}

export function CorrelationHeatmap({ symbols, matrix }: { symbols: string[]; matrix: (number | null)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="border-separate text-xs tabular" style={{ borderSpacing: 2 }}>
        <caption className="sr-only">Correlation of daily returns between your holdings</caption>
        <thead>
          <tr>
            <th />
            {symbols.map((s) => (
              <th key={s} scope="col" className="px-1 pb-1 font-medium text-muted">
                <span className="inline-block max-w-16 truncate align-bottom">{s}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={symbols[i]}>
              <th scope="row" className="pr-2 text-right font-medium text-muted">
                {symbols[i]}
              </th>
              {row.map((v, j) => (
                <td
                  key={j}
                  title={`${symbols[i]} × ${symbols[j]}: ${v ?? "n/a"}`}
                  className={`size-11 rounded text-center ${Math.abs(v ?? 0) > 0.55 ? "text-white" : "text-text"}`}
                  style={{ background: corrColor(v) }}
                >
                  {v == null ? "—" : v.toFixed(2)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted" aria-hidden="true">
        <span>−1</span>
        <span className="h-2 w-40 rounded" style={{ background: "linear-gradient(90deg, var(--div-neg), var(--div-mid), var(--div-pos))" }} />
        <span>+1</span>
        <span className="ml-2">Higher = holdings move together (less diversification)</span>
      </div>
    </div>
  );
}
