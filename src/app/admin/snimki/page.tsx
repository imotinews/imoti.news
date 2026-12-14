import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { removeImageFromSite } from "@/lib/actions/stock-photos";
import { isAiIllustration } from "@/lib/images/ai-illustration";

function sourceLabel(url: string, inPool: boolean) {
  if (url.includes("images.unsplash.com")) return "Unsplash";
  if (isAiIllustration(url)) return "AI илюстрация";
  if (inPool) return "Склад";
  return "Друга";
}

// Every picture that readers can see right now, once each, newest use first.
// "Махни" takes it off all stories that use it and out of the stock pool.
export default async function AdminSitePicturesPage() {
  const [articles, pool] = await Promise.all([
    prisma.article.findMany({
      where: { status: "published", imageUrl: { not: null } },
      select: { title: true, slug: true, imageUrl: true },
      orderBy: { publishedAt: "desc" },
    }),
    prisma.stockPhoto.findMany({ select: { imageUrl: true } }),
  ]);
  const poolUrls = new Set(pool.map((p) => p.imageUrl));

  const byUrl = new Map<string, { titles: { title: string; slug: string }[] }>();
  for (const a of articles) {
    const url = a.imageUrl!;
    const entry = byUrl.get(url) ?? { titles: [] };
    entry.titles.push({ title: a.title, slug: a.slug });
    byUrl.set(url, entry);
  }
  const pictures = [...byUrl.entries()];

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Снимки на сайта</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Всички снимки, които читателите виждат сега ({pictures.length}). Ако някоя не ти харесва,
        натисни „Махни“: изчезва от всички новини с нея и от склада. Новините остават, само без
        снимка. Новите снимки идват само от „Stock снимки“.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {pictures.map(([url, { titles }]) => (
          <div key={url} className="overflow-hidden rounded-lg border border-border bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />
            <div className="space-y-2 p-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {sourceLabel(url, poolUrls.has(url))} · в {titles.length}{" "}
                {titles.length === 1 ? "новина" : "новини"}
              </p>
              <Link
                href={`/statia/${titles[0].slug}`}
                target="_blank"
                className="line-clamp-2 block text-sm text-foreground hover:text-primary"
              >
                {titles[0].title}
              </Link>
              <form
                action={async () => {
                  "use server";
                  await removeImageFromSite(url);
                }}
              >
                <button
                  type="submit"
                  className="w-full rounded-md border border-red-300 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  Махни
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
