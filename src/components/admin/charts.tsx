"use client";

import { useState } from "react";
import type { DailySeriesPoint } from "./types";

interface SeriesDef {
  key: "users" | "posts" | "comments" | "chats";
  label: string;
  color: string;
}

const ALL_SERIES: SeriesDef[] = [
  { key: "chats", label: "Live Chats", color: "#5c8a73" },
  { key: "posts", label: "Posts", color: "#71717a" },
  { key: "comments", label: "Comments", color: "#b57c82" },
  { key: "users", label: "New Users", color: "#64748b" },
];

export function ActivityAreaChart({
  data,
  height = 220,
  defaultKeys = ["chats", "posts", "users"],
}: {
  data: DailySeriesPoint[];
  height?: number;
  defaultKeys?: ("users" | "posts" | "comments" | "chats")[];
}) {
  const [activeKeys, setActiveKeys] = useState<string[]>(defaultKeys);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-zinc-400 dark:text-zinc-500">
        No activity data yet.
      </div>
    );
  }

  const width = 680;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const visibleSeries = ALL_SERIES.filter((s) => activeKeys.includes(s.key));
  const rawMax = Math.max(
    1,
    ...data.flatMap((d) => visibleSeries.map((s) => d[s.key]))
  );
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax * 1.15);

  const getX = (idx: number) =>
    padLeft + (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW);
  const getY = (val: number) => padTop + innerH - (val / yMax) * innerH;

  const yTicks = [0, Math.round(yMax / 2), yMax];

  function toggleSeries(key: string) {
    setActiveKeys((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_SERIES.map((s) => {
            const on = activeKeys.includes(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  on
                    ? "border-zinc-300 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    : "border-zinc-200 bg-zinc-50 text-zinc-400 hover:text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${on ? "" : "bg-zinc-300 dark:bg-zinc-700"}`}
                  style={on ? { backgroundColor: s.color } : undefined}
                />
                {s.label}
              </button>
            );
          })}
        </div>
        {hoverIdx !== null && data[hoverIdx] && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {data[hoverIdx].label}:
            </span>
            {visibleSeries.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {data[hoverIdx][s.key]}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-zinc-200 dark:stroke-zinc-800"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={10}
                  className="fill-zinc-400 dark:fill-zinc-500"
                  fontFamily="var(--font-mono), monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {visibleSeries.map((s) => {
            const linePoints = data
              .map((d, i) => `${getX(i).toFixed(1)},${getY(d[s.key]).toFixed(1)}`)
              .join(" ");
            const areaPoints = `${getX(0).toFixed(1)},${(padTop + innerH).toFixed(1)} ${linePoints} ${getX(data.length - 1).toFixed(1)},${(padTop + innerH).toFixed(1)}`;
            return (
              <g key={s.key}>
                <polygon points={areaPoints} fill={s.color} fillOpacity={0.07} />
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={getX(hoverIdx)}
              y1={padTop}
              x2={getX(hoverIdx)}
              y2={padTop + innerH}
              stroke="#a1a1aa"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
          )}

          {data.map((d, i) => {
            const cx = getX(i);
            const showLabel =
              i === 0 || i === data.length - 1 || i % 3 === 0;
            return (
              <g key={d.date}>
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 6}
                    textAnchor={
                      i === 0
                        ? "start"
                        : i === data.length - 1
                          ? "end"
                          : "middle"
                    }
                    fontSize={10}
                    fill="#a1a1aa"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {d.label}
                  </text>
                )}
                {hoverIdx === i &&
                  visibleSeries.map((s) => (
                    <circle
                      key={s.key}
                      cx={cx}
                      cy={getY(d[s.key])}
                      r={3.5}
                      fill={s.color}
                      className="stroke-white dark:stroke-zinc-900"
                      strokeWidth={1.5}
                    />
                  ))}
                <rect
                  x={cx - innerW / Math.max(2, data.length * 2)}
                  y={padTop}
                  width={innerW / Math.max(1, data.length)}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function HorizontalBarList({
  items,
  accentColor = "#5c8a73",
  barClassName,
  emptyText = "No data available.",
}: {
  items: { label: string; value: number; meta?: string }[];
  accentColor?: string;
  barClassName?: string;
  emptyText?: string;
}) {
  if (items.length === 0) {
    return <p className="py-4 text-center text-xs text-zinc-400 dark:text-zinc-500">{emptyText}</p>;
  }
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const total = Math.max(
    1,
    items.reduce((sum, i) => sum + i.value, 0)
  );

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.round((item.value / maxVal) * 100);
        const share = Math.round((item.value / total) * 100);
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                {item.label}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {item.value}
                {item.meta ? ` ${item.meta}` : ` (${share}%)`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barClassName ?? ""}`}
                style={{
                  width: `${Math.max(2, pct)}%`,
                  backgroundColor: barClassName ? undefined : accentColor,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VerificationRing({
  verified,
  total,
}: {
  verified: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((verified / total) * 100) : 0;
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
          <circle
            cx={42}
            cy={42}
            r={r}
            fill="none"
            className="stroke-zinc-200 dark:stroke-zinc-800"
            strokeWidth={8}
          />
          <circle
            cx={42}
            cy={42}
            r={r}
            fill="none"
            stroke="#5c8a73"
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
          {pct}%
        </div>
      </div>
      <div className="min-w-0 text-xs">
        <p className="font-semibold text-zinc-900 dark:text-zinc-100">Email Verification Rate</p>
        <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
          <span className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{verified}</span>{" "}
          verified of{" "}
          <span className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{total}</span>{" "}
          accounts
        </p>
        <p className="mt-1 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
          {Math.max(0, total - verified)} pending verification
        </p>
      </div>
    </div>
  );
}
