"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { deleteImage } from "@/lib/images/store";
import { backfillMissingCoverImages } from "@/lib/actions/stock-photo-fallback";
import { put } from "@vercel/blob";
import { fetchWikimediaPhoto } from "@/lib/images/wikimedia";

export type WikimediaAddState = { status: "idle" | "success" | "error"; message?: string };

// Paste a Wikimedia Commons / Wikipedia link: the photo is checked for a free
// licence, stored in our Blob storage and added to the pool with its author
// and licence, so the credit under it appears by itself.
export async function addStockPhotoFromWikimedia(
  _prev: WikimediaAddState,
  formData: FormData
): Promise<WikimediaAddState> {
  await requireAdmin();
  const link = String(formData.get("link") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const city = String(formData.get("city") ?? "").trim().slice(0, 60) || null;
  if (!link) return { status: "error", message: "Постави линк към снимката." };

  try {
    const photo = await fetchWikimediaPhoto(link);
    const existing = await prisma.stockPhoto.findFirst({ where: { attributionUrl: photo.pageUrl } });
    if (existing) return { status: "error", message: "Тази снимка вече е в склада." };

    const extension = photo.contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
    const safeName = photo.fileTitle.replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9-]/gi, "-").slice(0, 50);
    const blob = await put(`stock/wiki-${safeName}-${Date.now()}.${extension}`, photo.bytes, {
      access: "public",
      contentType: photo.contentType,
    });
    await prisma.stockPhoto.create({
      data: {
        imageUrl: blob.url,
        categoryId,
        city,
        attributionName: photo.author,
        attributionUrl: photo.pageUrl,
        attributionSource: photo.credit,
      },
    });
    revalidatePath("/admin/stock-photos");
    return { status: "success", message: `Добавена: ${photo.author}, ${photo.credit}` };
  } catch (error) {
    return { status: "error", message: (error as Error).message };
  }
}

export async function updateStockPhotoCity(id: string, formData: FormData) {
  await requireAdmin();
  const city = String(formData.get("city") ?? "").trim().slice(0, 60) || null;
  await prisma.stockPhoto.update({ where: { id }, data: { city } });
  revalidatePath("/admin/stock-photos");
}

async function requireAdmin() {
  const session = await auth();
  if (!session) {
    throw new Error("Не сте влезли в системата.");
  }
}

// Files upload straight from the browser to Blob storage -- this only
// persists the resulting URLs, keeping the request tiny no matter how
// many photos are selected at once.
export async function createStockPhotosFromUrls(urls: string[], categoryId: string | null) {
  await requireAdmin();
  for (const url of urls) {
    await prisma.stockPhoto.create({ data: { imageUrl: url, categoryId } });
  }
  revalidatePath("/admin/stock-photos");
}

export async function runStockPhotoBackfill(): Promise<{ assigned: number; skipped: number }> {
  await requireAdmin();
  const result = await backfillMissingCoverImages();
  revalidatePath("/admin/articles");
  revalidatePath("/admin/stock-photos");
  revalidatePath("/");
  return result;
}

export async function updateStockPhotoCategory(id: string, formData: FormData) {
  await requireAdmin();
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  await prisma.stockPhoto.update({ where: { id }, data: { categoryId } });
  revalidatePath("/admin/stock-photos");
}

export async function deleteStockPhoto(id: string) {
  await requireAdmin();

  const photo = await prisma.stockPhoto.findUnique({ where: { id } });
  if (!photo) return;

  await prisma.stockPhoto.delete({ where: { id } });
  // Articles that already picked this photo keep their own copy of the URL
  // and go on displaying it fine -- deleting it here only removes it from
  // the picker for future selections. If nothing else references it, the
  // blob itself is deleted; deleteArticleImage's stock-check protects any
  // article that's still actively using it (see articles.ts).
  const stillUsed = await prisma.article.findFirst({ where: { imageUrl: photo.imageUrl } });
  if (!stillUsed) {
    await deleteImage(photo.imageUrl);
  }

  revalidatePath("/admin/stock-photos");
}

// "Махни" on the site-pictures review page: the picture disappears from every
// story that uses it and from the stock pool, so it is never picked again.
// Stories keep their text and simply show no picture.
export async function removeImageFromSite(imageUrl: string) {
  await requireAdmin();
  if (!imageUrl) return;
  await prisma.$transaction([
    prisma.article.updateMany({
      where: { imageUrl },
      data: { imageUrl: null, imageAttributionName: null, imageAttributionUrl: null },
    }),
    prisma.stockPhoto.deleteMany({ where: { imageUrl } }),
  ]);
  revalidatePath("/admin/snimki");
  revalidatePath("/admin/stock-photos");
  revalidatePath("/", "layout");
}
