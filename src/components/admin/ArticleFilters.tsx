"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { articleListHref, PERIOD_OPTIONS, type ArticleFilterValues } from "@/lib/admin/article-list";

type Option = { value: string; label: string };

export default function ArticleFilters({
  values,
  categoryOptions,
  sourceOptions,
}: {
  values: ArticleFilterValues;
  categoryOptions: Option[];
  sourceOptions: Option[];
}) {
  const router = useRouter();
  const [q, setQ] = useState(values.q ?? "");

  function go(next: Partial<ArticleFilterValues>) {
    router.push(articleListHref({ ...values, ...next }));
  }

  const selectClass = "rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground";
  const changed =
    values.category || values.source || values.q || values.image || values.writer || values.sort ||
    (values.period && values.period !== "all");

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Период"
          value={values.period ?? "all"}
          onChange={(e) => go({ period: e.target.value })}
          className={selectClass}
        >
          {PERIOD_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Категория"
          value={values.category ?? ""}
          onChange={(e) => go({ category: e.target.value })}
          className={selectClass}
        >
          <option value="">Всички категории</option>
          {categoryOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Източник"
          value={values.source ?? ""}
          onChange={(e) => go({ source: e.target.value })}
          className={selectClass}
        >
          <option value="">Всички източници</option>
          {sourceOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go({ q: q.trim() });
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Търси в заглавието…"
            aria-label="Търсене в заглавието"
            className={`${selectClass} w-60`}
          />
          <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
            Търси
          </button>
        </form>

        <select
          aria-label="Снимка"
          value={values.image ?? ""}
          onChange={(e) => go({ image: e.target.value })}
          className={selectClass}
        >
          <option value="">Със и без снимка</option>
          <option value="yes">Със снимка</option>
          <option value="no">Без снимка</option>
        </select>

        <select
          aria-label="Как е писана"
          value={values.writer ?? ""}
          onChange={(e) => go({ writer: e.target.value })}
          className={selectClass}
        >
          <option value="">Всякак писани</option>
          <option value="new">По новия начин (проверени)</option>
          <option value="old">По стария начин</option>
        </select>

        <select
          aria-label="Подредба"
          value={values.sort ?? ""}
          onChange={(e) => go({ sort: e.target.value })}
          className={selectClass}
        >
          <option value="">Подредба: обичайната</option>
          <option value="published">По дата на публикуване</option>
          <option value="newest">Най-новите създадени първо</option>
          <option value="oldest">Най-старите създадени първо</option>
        </select>

        {changed && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              router.push(articleListHref({ status: values.status }));
            }}
            className="text-sm text-muted-foreground hover:text-primary hover:underline"
          >
            Изчисти филтрите
          </button>
        )}
      </div>
    </div>
  );
}
