"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const MOTION = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// Shows one of several slides and moves on by itself (decided 22.12.2026).
// "tabs": buttons above with a thin progress line (the box next to the lead).
// "arrows": ‹ › and dots below (the neighbourhood section).
// Stops while the pointer is over it and never moves by itself for readers who
// asked their device for reduced motion. All slides share one grid cell, so the
// box keeps the height of the tallest one and nothing below it jumps.
export default function Rotator({
  slides,
  labels,
  interval,
  variant,
}: {
  slides: ReactNode[];
  labels: string[];
  interval: number;
  variant: "tabs" | "arrows";
}) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(MOTION).matches, () => false);
  const bar = useRef<HTMLSpanElement>(null);
  const count = slides.length;

  // Restart the clock on every change of slide; keep the elapsed time across a pause.
  const elapsed = useRef(0);
  useEffect(() => {
    elapsed.current = 0;
  }, [current]);
  useEffect(() => {
    if (still || paused || count < 2) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      elapsed.current += now - last;
      last = now;
      if (bar.current) bar.current.style.width = `${Math.min(100, (elapsed.current / interval) * 100)}%`;
      if (elapsed.current >= interval) setCurrent((c) => (c + 1) % count);
    }, 100);
    return () => clearInterval(timer);
  }, [still, paused, count, interval, current]);

  if (count === 0) return null;
  const go = (i: number) => {
    if (bar.current) bar.current.style.width = "0%";
    setCurrent((i + count) % count);
  };

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {variant === "tabs" && count > 1 && (
        <>
          <div className="flex gap-1" role="tablist">
            {labels.map((label, i) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={i === current}
                onClick={() => go(i)}
                className={`flex-1 border py-1 text-xs font-bold tracking-wide ${
                  i === current ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mb-2.5 mt-0 h-0.5 bg-border" aria-hidden="true">
            {!still && <span ref={bar} className="block h-0.5 w-0 bg-primary" />}
          </div>
        </>
      )}

      <div className="grid">
        {slides.map((slide, i) => (
          <div
            key={i}
            aria-hidden={i !== current}
            className={`col-start-1 row-start-1 transition-opacity duration-500 ${
              i === current ? "opacity-100" : "pointer-events-none invisible opacity-0"
            }`}
          >
            {slide}
          </div>
        ))}
      </div>

      {variant === "arrows" && count > 1 && (
        <div className="mt-5 flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label="Назад"
              onClick={() => go(current - 1)}
              className="h-10 w-10 rounded-full border border-border bg-muted text-2xl leading-none hover:border-primary hover:text-primary"
            >
              ‹
            </button>
            <div className="flex gap-2">
              {labels.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  aria-current={i === current}
                  onClick={() => go(i)}
                  className={`h-3 w-3 rounded-full ${i === current ? "bg-primary" : "bg-border hover:bg-muted-foreground"}`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Напред"
              onClick={() => go(current + 1)}
              className="h-10 w-10 rounded-full border border-border bg-muted text-2xl leading-none hover:border-primary hover:text-primary"
            >
              ›
            </button>
          </div>
          <span className="text-sm text-muted-foreground">
            {current + 1} от {count}: {labels[current]}
          </span>
        </div>
      )}
    </div>
  );
}
