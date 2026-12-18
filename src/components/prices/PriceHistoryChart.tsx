"use client";

import { useEffect, useRef, useState } from "react";

export type HistorySeries = { city: string; values: (number | null)[] };

// Colours checked for colour-blind separation and contrast on the paper
// background (dataviz validator, 19.12.2026). Plovdiv keeps the site's petrol.
const COLORS = ["#007f9e", "#d2691e", "#7a5195", "#a8861c"];

const MONTHS = ["яну", "фев", "мар", "апр", "май", "юни", "юли", "авг", "сеп", "окт", "ное", "дек"];
const monthLabel = (iso: string) => {
  const d = new Date(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

// A line per city, month by month. The first series is drawn on top and a
// little thicker. Rendered at the real width of its box, so text stays
// readable on a phone.
export default function PriceHistoryChart({ months, series }: { months: string[]; series: HistorySeries[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const narrow = width < 520;
  const height = narrow ? 260 : 320;
  const pad = { top: 12, right: narrow ? 92 : 112, bottom: 26, left: 44 };
  const plotW = Math.max(width - pad.left - pad.right, 50);
  const plotH = height - pad.top - pad.bottom;

  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const step = 500;
  const yMax = Math.ceil(Math.max(...all, step) / step) * step;
  const x = (i: number) => pad.left + (months.length > 1 ? (i / (months.length - 1)) * plotW : 0);
  const y = (v: number) => pad.top + plotH - (v / yMax) * plotH;

  const path = (values: (number | null)[]) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  // Labels at the end of each line, pushed apart so they never overlap.
  const ends = series
    .map((s, i) => {
      const last = [...s.values].reverse().find((v): v is number => v !== null) ?? 0;
      return { i, city: s.city, value: last, pos: y(last) };
    })
    .sort((a, b) => a.pos - b.pos);
  for (let k = 1; k < ends.length; k++) ends[k].pos = Math.max(ends[k].pos, ends[k - 1].pos + 30);

  const years = months
    .map((m, i) => ({ i, d: new Date(m) }))
    .filter(({ d }) => d.getUTCMonth() === 0 && d.getUTCFullYear() % (narrow ? 4 : 2) === 0);

  const onMove = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = (clientX - rect.left - pad.left) / plotW;
    setHover(Math.min(months.length - 1, Math.max(0, Math.round(rel * (months.length - 1)))));
  };

  const tipLeft = hover !== null && x(hover) > width / 2;

  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {series.map((s, i) => (
          <li key={s.city} className="flex items-center gap-1.5">
            <i className="inline-block h-[3px] w-5 rounded-full" style={{ background: COLORS[i] }} />
            <span className={i === 0 ? "font-bold" : ""}>{s.city}</span>
          </li>
        ))}
      </ul>
      <div
        ref={box}
        className="relative touch-pan-y select-none"
        onMouseMove={(e) => onMove(e.clientX)}
        onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => onMove(e.touches[0].clientX)}
        onTouchMove={(e) => onMove(e.touches[0].clientX)}
      >
        <svg width={width} height={height} role="img" aria-label="Средна цена на кв. м по месеци" className="block">
          {Array.from({ length: yMax / step + 1 }, (_, k) => k * step).map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={pad.left + plotW} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#8b8178" : "#e3d6c7"} />
              <text x={pad.left - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="#5f5850">
                {v}
              </text>
            </g>
          ))}
          {years.map(({ i, d }) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize={12} fill="#5f5850">
              {d.getUTCFullYear()}
            </text>
          ))}
          {[...series].reverse().map((s) => {
            const i = series.indexOf(s);
            return (
              <path
                key={s.city}
                d={path(s.values)}
                fill="none"
                stroke={COLORS[i]}
                strokeWidth={i === 0 ? 3 : 2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}
          {ends.map((e) => (
            <g key={e.city}>
              <text x={pad.left + plotW + 8} y={e.pos} fontSize={13} fontWeight={e.i === 0 ? 700 : 500} fill="#1a1817">
                {e.city}
              </text>
              <text x={pad.left + plotW + 8} y={e.pos + 14} fontSize={12} fill="#5f5850">
                {e.value} €/м²
              </text>
            </g>
          ))}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + plotH} stroke="#1a1817" strokeOpacity={0.35} />
              {series.map((s, i) => {
                const v = s.values[hover];
                return v === null ? null : (
                  <circle key={s.city} cx={x(hover)} cy={y(v)} r={4.5} fill={COLORS[i]} stroke="#f8efe4" strokeWidth={2} />
                );
              })}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-sm border border-border bg-[#fffdf9] px-3 py-2 text-sm shadow-sm"
            style={tipLeft ? { right: width - x(hover) + 10 } : { left: x(hover) + 10 }}
          >
            <b className="block">{monthLabel(months[hover])}</b>
            {series.map((s, i) => (
              <span key={s.city} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-2 w-2 rounded-full" style={{ background: COLORS[i] }} />
                  {s.city}
                </span>
                <b>{s.values[hover] ?? "–"}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
