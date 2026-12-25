"use client";

import { useState } from "react";
import Link from "next/link";

type Category = { slug: string; name: string };

export default function MobileMenu({
  categories,
  extraLinks = [],
}: {
  categories: Category[];
  extraLinks?: { href: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={open ? "Затвори менюто" : "Меню"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 items-center gap-2 font-semibold text-foreground hover:text-primary"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6" aria-hidden="true">
          {open ? (
            <path strokeLinecap="round" d="M6 18 18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
          )}
        </svg>
        <span className="hidden sm:inline">Меню</span>
      </button>

      {open && (
        <div className="absolute left-0 top-12 z-50 w-72 border border-border border-t-[3px] border-t-foreground bg-muted p-5 shadow-lg">
          <nav className="flex flex-col">
            <Link href="/" onClick={close} className="py-2 font-serif text-lg font-semibold hover:text-primary">
              Начало
            </Link>
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/kategoriya/${category.slug}`}
                onClick={close}
                className="py-2 font-serif text-lg font-semibold hover:text-primary"
              >
                {category.name}
              </Link>
            ))}
            {extraLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                className="py-2 font-serif text-lg font-semibold hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-2 border-t border-border" />
            <Link href="/tarsene" onClick={close} className="py-2 text-base hover:text-primary">
              Търсене
            </Link>
            <Link href="/spravochnik" onClick={close} className="py-2 text-base hover:text-primary">
              Справочник
            </Link>
            <Link href="/#newsletter" onClick={close} className="py-2 text-base hover:text-primary">
              Бюлетин
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
