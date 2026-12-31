import { prisma } from "@/lib/prisma";
import { findCityInText } from "@/lib/cities";

const SHOWN = 20;

// The stock photos offered under a story in the admin: first those of the
// place its headline names, then the newest.
export async function stockChoicesFor(articleId: string) {
  const select = { id: true, imageUrl: true, city: true } as const;
  const [article, photos] = await Promise.all([
    prisma.article.findUnique({ where: { id: articleId }, select: { title: true } }),
    prisma.stockPhoto.findMany({ orderBy: { createdAt: "desc" }, select }),
  ]);
  const towns = [...new Set(photos.flatMap((photo) => photo.city ?? []))];
  const town = article && findCityInText(article.title, towns);
  if (!town) return photos.slice(0, SHOWN);
  return [...photos.filter((p) => p.city === town), ...photos.filter((p) => p.city !== town)].slice(0, SHOWN);
}
