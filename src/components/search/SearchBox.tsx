"use client";

import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// The search field: results follow the typing (a short pause, then the page
// updates), Enter still works, and the × clears it. Keeps the chosen chips.
export default function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A popular-search link or the back button changes the address: follow it,
  // but not while the address only echoes what is being typed.
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    if (initial !== value.trim()) setValue(initial);
  }

  const go = (q: string) => {
    const next = new URLSearchParams(params.toString());
    if (q.trim()) next.set("q", q.trim());
    else next.delete("q");
    next.delete("n");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const onChange = (q: string) => {
    setValue(q);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => go(q), 350);
  };

  return (
    <form
      role="search"
      className="relative max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        go(value);
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <label htmlFor="q" className="sr-only">
        Какво търсиш
      </label>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id="q"
        name="q"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={!initial}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Квартал, тема, име, канал…"
        className="w-full rounded-[3px] border border-foreground/40 bg-white py-3.5 pl-12 pr-12 text-[17px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Изчисти"
          onClick={() => {
            setValue("");
            go("");
            document.getElementById("q")?.focus();
          }}
          className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-xl text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          ×
        </button>
      )}
      <span
        aria-hidden="true"
        className={`absolute -bottom-px left-0 h-0.5 bg-primary transition-all duration-500 ${pending ? "w-full opacity-100" : "w-0 opacity-0"}`}
      />
    </form>
  );
}
