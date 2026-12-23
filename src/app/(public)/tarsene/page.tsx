import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import SearchBox from "@/components/search/SearchBox";
import { formatArticleDate } from "@/lib/article-helpers";
import { youtubeThumbnail } from "@/lib/youtube";
import {
  PAGE_SIZE,
  POPULAR_SEARCHES,
  SEARCH_KINDS,
  SEARCH_PERIODS,
  highlightPattern,
  searchArticles,
  type SearchHit,
} from "@/lib/search";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Търсене",
  robots: { index: false, follow: true },
};

type Params = { q?: string; vid?: string; period?: string; n?: string };

function hrefWith(current: Params, change: Partial<Params>): string {
  const next = { ...current, ...change };
  const qs = new URLSearchParams();
  if (next.q) qs.set("q", next.q);
  if (next.vid) qs.set("vid", next.vid);
  if (next.period) qs.set("period", next.period);
  if (next.n && change.n !== undefined) qs.set("n", next.n);
  const s = qs.toString();
  return s ? `/tarsene?${s}` : "/tarsene";
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-[15px] font-semibold transition-colors ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-foreground/25 bg-white/60 text-foreground hover:border-foreground"
      }`}
    >
      {children}
    </Link>
  );
}

function Highlight({ text, pattern }: { text: string; pattern: RegExp | null }) {
  if (!pattern) return <>{text}</>;
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-[2px] bg-[#f3dfa2] px-0.5 text-inherit">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

function PlayBadge({ small }: { small?: boolean }) {
  return (
    <span
      className={`absolute bottom-2 left-2 flex items-center justify-center rounded-full bg-foreground/85 text-background ${small ? "h-8 w-8" : "h-11 w-11"}`}
    >
      <svg viewBox="0 0 24 24" className={`ml-0.5 ${small ? "h-4 w-4" : "h-5 w-5"}`} fill="currentColor" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
    </span>
  );
}

function ResultRow({ hit, pattern }: { hit: SearchHit; pattern: RegExp | null }) {
  const picture = hit.youtubeId ? youtubeThumbnail(hit.youtubeId) : hit.imageUrl;
  const label = hit.youtubeId ? `Видео · ${hit.sourceName.replace(/\s*\(YouTube\)$/, "")}` : hit.category?.name;
  return (
    <Link href={`/statia/${hit.slug}`} className="group flex items-start gap-4 py-4 sm:gap-5">
      <div className="min-w-0 flex-1">
        {label && <span className="text-[14px] font-bold leading-none text-primary">{label}</span>}
        <h2 className="mt-1 font-serif text-[19px] font-semibold leading-snug text-foreground group-hover:text-primary sm:text-[21px]">
          <Highlight text={hit.title} pattern={pattern} />
        </h2>
        {hit.excerpt && (
          <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-muted-foreground">
            <Highlight text={hit.excerpt} pattern={pattern} />
          </p>
        )}
        {hit.publishedAt && <div className="mt-1.5 text-sm text-muted-foreground">{formatArticleDate(hit.publishedAt)}</div>}
      </div>
      {picture && (
        <div
          className={`relative shrink-0 overflow-hidden bg-black ${hit.youtubeId ? "aspect-video w-32 sm:w-48" : "h-20 w-20 sm:h-28 sm:w-40"}`}
        >
          <ArticleImage src={picture} alt="" sizes="192px" />
          {hit.youtubeId && <PlayBadge small />}
        </div>
      )}
    </Link>
  );
}

function VideoCard({ hit, pattern = null }: { hit: SearchHit; pattern?: RegExp | null }) {
  return (
    <Link href={`/statia/${hit.slug}`} className="group block">
      <div className="relative aspect-video overflow-hidden bg-black">
        <ArticleImage src={youtubeThumbnail(hit.youtubeId!)} alt="" sizes="(min-width: 1024px) 25vw, 50vw" />
        <PlayBadge />
      </div>
      <span className="mt-2 block text-[14px] font-bold leading-none text-primary">
        {hit.sourceName.replace(/\s*\(YouTube\)$/, "")}
      </span>
      <h3 className="mt-1 line-clamp-3 font-serif text-[17px] font-semibold leading-snug text-foreground group-hover:text-primary">
        <Highlight text={hit.title} pattern={pattern} />
      </h3>
      {hit.publishedAt && <span className="mt-1 block text-sm text-muted-foreground">{formatArticleDate(hit.publishedAt)}</span>}
    </Link>
  );
}

const plural = (n: number, video: boolean) =>
  video ? (n === 1 ? "видео" : "видеа") : n === 1 ? "новина" : "новини";

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const q = (params.q ?? "").slice(0, 100);
  const vid = SEARCH_KINDS.some((k) => k.id === params.vid) ? params.vid! : "";
  const period = SEARCH_PERIODS.some((p) => p.id === params.period) ? params.period! : "";
  const limit = Math.min(Math.max(Number(params.n) || PAGE_SIZE, PAGE_SIZE), 300);
  const current: Params = { q: q || undefined, vid: vid || undefined, period: period || undefined };

  const browsing = !q.trim() && !vid && !period;
  const [result, videos] = await Promise.all([
    searchArticles({ query: q, kind: vid, period, limit: browsing ? 8 : limit, excludeVideo: browsing }),
    browsing ? searchArticles({ query: "", kind: "video", period: "", limit: 4 }) : null,
  ]);
  const pattern = highlightPattern(q);
  const kindLabel = SEARCH_KINDS.find((k) => k.id === vid)?.label;

  return (
    <Container>
      <div className="pb-4 pt-8">
        <h1 className="font-serif text-[34px] font-bold leading-tight text-foreground sm:text-[44px]">Търсене</h1>
        <div className="mt-4">
          <Suspense fallback={<div className="h-[54px] max-w-2xl rounded-[3px] border border-foreground/40 bg-white" />}>
            <SearchBox initial={q} />
          </Suspense>
        </div>

        <nav aria-label="Какво търсиш" className="-mx-4 mt-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className="flex gap-2 pb-1 sm:flex-wrap">
            <Chip href={hrefWith(current, { vid: undefined })} active={!vid}>
              Всичко
            </Chip>
            {SEARCH_KINDS.map((k) => (
              <Chip key={k.id} href={hrefWith(current, { vid: k.id })} active={vid === k.id}>
                {k.id === "video" ? "▶ Видео" : k.label}
              </Chip>
            ))}
          </div>
        </nav>

        <nav aria-label="Кога" className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2 text-[15px]">
          {SEARCH_PERIODS.map((p) => {
            const active = period === p.id;
            return (
              <Link
                key={p.id || "all"}
                href={hrefWith(current, { period: p.id || undefined })}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={`rounded-[3px] px-3 py-1.5 ${active ? "bg-primary font-bold text-white" : "text-foreground hover:bg-muted"}`}
              >
                {p.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border pb-12 pt-6">
        {browsing ? (
          <>
            {videos && videos.hits.length > 0 && (
              <section>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Последни видеа</h2>
                  <Link href={hrefWith(current, { vid: "video" })} scroll={false} className="text-sm font-bold text-primary hover:underline">
                    Всички видеа →
                  </Link>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-6 lg:grid-cols-4">
                  {videos.hits.map((v) => (
                    <VideoCard key={v.id} hit={v} />
                  ))}
                </div>
              </section>
            )}

            <section className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Последни новини</h2>
                <div className="mt-1 divide-y divide-border">
                  {result.hits.map((hit) => (
                    <ResultRow key={hit.id} hit={hit} pattern={null} />
                  ))}
                </div>
              </div>
              <aside>
                <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Често търсени</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((s) => (
                    <Link
                      key={s}
                      href={hrefWith({}, { q: s })}
                      className="rounded-[3px] border border-border bg-white/60 px-3 py-1.5 text-[15px] hover:border-foreground"
                    >
                      {s}
                    </Link>
                  ))}
                </div>
              </aside>
            </section>
          </>
        ) : (
          <>
            <p className="text-[15px] text-muted-foreground" aria-live="polite">
              {result.total === 0 ? (
                <>Няма намерени новини{q ? <> за „{q}“</> : null}{kindLabel ? <> в „{kindLabel}“</> : null}.</>
              ) : result.loose ? (
                <>Няма новина с всички думи. Ето новините с някои от тях ({result.total}):</>
              ) : (
                <>
                  {result.total} {plural(result.total, vid === "video")}
                  {q ? <> за „{q}“</> : null}
                  {kindLabel && vid !== "video" ? <> · {kindLabel}</> : null}
                </>
              )}
            </p>

            {result.total === 0 && (
              <div className="mt-4 flex flex-wrap gap-2 text-[15px]">
                {(vid || period) && q && (
                  <Link href={hrefWith({ q }, {})} className="rounded-[3px] bg-foreground px-4 py-2 font-bold text-background">
                    Търси „{q}“ навсякъде
                  </Link>
                )}
                {POPULAR_SEARCHES.slice(0, 5).map((s) => (
                  <Link key={s} href={hrefWith({}, { q: s })} className="rounded-[3px] border border-border bg-white/60 px-3 py-2 hover:border-foreground">
                    {s}
                  </Link>
                ))}
              </div>
            )}

            {vid === "video" ? (
              <div className="mt-4 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {result.hits.map((hit) => (
                  <VideoCard key={hit.id} hit={hit} pattern={pattern} />
                ))}
              </div>
            ) : (
              <div className="mt-2 max-w-[900px] divide-y divide-border">
                {result.hits.map((hit) => (
                  <ResultRow key={hit.id} hit={hit} pattern={pattern} />
                ))}
              </div>
            )}

            {result.total > result.hits.length && (
              <Link
                href={hrefWith(current, { n: String(limit + PAGE_SIZE) })}
                scroll={false}
                className="mt-6 inline-block rounded-[3px] border border-foreground px-6 py-3 text-[15px] font-bold hover:bg-foreground hover:text-background"
              >
                Покажи още ({result.total - result.hits.length})
              </Link>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
