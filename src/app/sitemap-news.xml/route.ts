import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { siteUrl } from "@/lib/newsletter/resend-client";

export const dynamic = "force-dynamic";

// Google News sitemap (decided 23.12.2026): only first-hand stories, and only
// from the last two days, as Google News asks.
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export async function GET() {
  const since = new Date(Date.now() - 2 * 86_400_000);
  const articles = await prisma.article.findMany({
    where: { ...live(), firstHand: true, publishedAt: { gte: since, lte: new Date() } },
    select: { slug: true, title: true, publishedAt: true },
    orderBy: { publishedAt: "desc" },
    take: 1000,
  });

  const items = articles
    .map(
      (a) => `  <url>
    <loc>${esc(siteUrl(`/statia/${a.slug}`))}</loc>
    <news:news>
      <news:publication>
        <news:name>imoti.news</news:name>
        <news:language>bg</news:language>
      </news:publication>
      <news:publication_date>${a.publishedAt!.toISOString()}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items}
</urlset>
`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" },
  });
}
