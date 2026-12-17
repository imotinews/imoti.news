import { prisma } from "@/lib/prisma";
import { findCityInText } from "@/lib/cities";

type PoolPhoto = {
  id: string;
  imageUrl: string;
  categoryId: string | null;
  city: string | null;
  lastUsedAt: Date | null;
  attributionName: string | null;
  attributionUrl: string | null;
  attributionSource: string | null;
  sourceUrl: string | null;
  createdAt: Date;
};

const POOL_SELECT = {
  id: true,
  imageUrl: true,
  categoryId: true,
  city: true,
  lastUsedAt: true,
  attributionName: true,
  attributionUrl: true,
  attributionSource: true,
  sourceUrl: true,
  createdAt: true,
} as const;

// Which pool photo a story gets (rule of 17.12.2026):
// 1. If the headline names a town that has photos, one of that town's photos
//    (same section first). A town photo never goes on a story about another town.
// 2. Otherwise a photo of the story's section that has no town.
// Within each choice, the one used longest ago, so pictures take turns.
export function pickStockPhoto(
  article: { title: string; categoryId: string | null },
  pool: PoolPhoto[]
): PoolPhoto | null {
  const towns = [...new Set(pool.map((photo) => photo.city).filter((c): c is string => Boolean(c)))];
  const town = findCityInText(article.title, towns);
  let choices: PoolPhoto[] = [];
  if (town) {
    const townPhotos = pool.filter((photo) => photo.city === town);
    const sameSection = townPhotos.filter((photo) => photo.categoryId === article.categoryId);
    choices = sameSection.length > 0 ? sameSection : townPhotos;
  }
  if (choices.length === 0 && article.categoryId) {
    choices = pool.filter((photo) => !photo.city && photo.categoryId === article.categoryId);
  }
  if (choices.length === 0) return null;
  const age = (photo: PoolPhoto) => photo.lastUsedAt?.getTime() ?? 0;
  return choices.reduce((oldest, photo) => (age(photo) < age(oldest) ? photo : oldest));
}

function creditOf(photo: PoolPhoto) {
  return {
    imageUrl: photo.imageUrl,
    imageAttributionName: photo.attributionName,
    imageAttributionUrl: photo.attributionUrl,
    imageAttributionSource: photo.attributionSource,
    imageSourceUrl: photo.sourceUrl,
    imageTakenAt: photo.sourceUrl ? photo.createdAt : null,
  };
}

// Called only at publish time (not on draft save) so there's still a
// window to add a real photo first.
export async function applyCategoryStockPhotoFallback(articleId: string) {
  const article = await prisma.article.findUnique({
    where: { id: articleId },
    select: { title: true, imageUrl: true, categoryId: true, _count: { select: { photos: true } } },
  });

  if (!article || article.imageUrl || article._count.photos > 0) {
    return;
  }

  // Only pictures from the approved pool (stock photos uploaded or kept on
  // purpose). The automatic Unsplash search was switched off on 15.12.2026:
  // it picked whatever matched the words, and some of it was ugly. No good
  // picture means the story goes out with its headline only.
  const pool = await prisma.stockPhoto.findMany({ select: POOL_SELECT });
  const photo = pickStockPhoto(article, pool);
  if (!photo) return;

  await prisma.$transaction([
    prisma.article.update({ where: { id: articleId }, data: creditOf(photo) }),
    prisma.stockPhoto.update({ where: { id: photo.id }, data: { lastUsedAt: new Date() } }),
  ]);
}

// Bulk backfill for existing articles that never got a cover image. The pool
// is read once; each pick is marked as just used in memory, so the pictures
// take turns across the whole run.
export async function backfillMissingCoverImages(): Promise<{ assigned: number; skipped: number }> {
  const [articles, pool] = await Promise.all([
    prisma.article.findMany({
      where: { imageUrl: null },
      select: {
        id: true,
        title: true,
        categoryId: true,
        photos: { orderBy: { order: "asc" }, take: 1, select: { imageUrl: true } },
      },
    }),
    prisma.stockPhoto.findMany({ select: POOL_SELECT }),
  ]);

  let assigned = 0;
  let skipped = 0;
  const writes: Promise<unknown>[] = [];
  const used = new Set<string>();
  let clock = Date.now();

  for (const article of articles) {
    // Already has its own gallery -- use that instead of a generic stock photo.
    const firstGalleryPhoto = article.photos[0]?.imageUrl;
    if (firstGalleryPhoto) {
      writes.push(prisma.article.update({ where: { id: article.id }, data: { imageUrl: firstGalleryPhoto } }));
      assigned += 1;
      continue;
    }
    const photo = pickStockPhoto(article, pool);
    if (!photo) {
      skipped += 1;
      continue;
    }
    photo.lastUsedAt = new Date(clock++);
    used.add(photo.id);
    writes.push(prisma.article.update({ where: { id: article.id }, data: creditOf(photo) }));
    assigned += 1;
  }

  for (const photo of pool) {
    if (used.has(photo.id)) {
      writes.push(prisma.stockPhoto.update({ where: { id: photo.id }, data: { lastUsedAt: photo.lastUsedAt } }));
    }
  }

  await Promise.all(writes);
  return { assigned, skipped };
}
