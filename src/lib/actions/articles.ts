"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { deriveExcerpt, generateUniqueSlug } from "@/lib/article-helpers";
import {
  uploadImage,
  deleteImage,
  generateImageWithAI,
  ImageGenQuotaError,
} from "@/lib/images/store";
import { applyCategoryStockPhotoFallback } from "@/lib/actions/stock-photo-fallback";
import { fetchPhotoFromLink } from "@/lib/images/from-link";
import { makeImageStat, parseImageStats, statMissingFromText, type ImageStat } from "@/lib/image-stats";
import { LEAD_STATS } from "@/lib/leads";
import { findPlaceInHeadline } from "@/lib/cities";
import { Prisma } from "@prisma/client";
import { youtubeIdFrom } from "@/lib/youtube";

async function requireAdmin() {
  const session = await auth();
  if (!session) {
    throw new Error("Не сте влезли в системата.");
  }
}

function parseContent(raw: string): string {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

// The YouTube field of the article form: a link, or empty for no video.
function youtubeFields(formData: FormData) {
  const raw = String(formData.get("youtubeUrl") ?? "").trim();
  if (!raw) return { youtubeId: null };
  const youtubeId = youtubeIdFrom(raw);
  if (!youtubeId) throw new Error("Линкът към видеото не е от YouTube.");
  return { youtubeId };
}

export async function createArticle(formData: FormData) {
  await requireAdmin();

  const title = String(formData.get("title") ?? "").trim();
  const content = parseContent(String(formData.get("content") ?? ""));
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const sourceName = String(formData.get("sourceName") ?? "").trim();
  const originalUrl = String(formData.get("originalUrl") ?? "").trim();
  const status = formData.get("status") === "published" ? "published" : "draft";

  if (!title || !content || !sourceName || !originalUrl) {
    throw new Error("Моля, попълни всички задължителни полета.");
  }

  const slug = await generateUniqueSlug(title);

  const article = await prisma.article.create({
    data: {
      slug,
      title,
      excerpt: deriveExcerpt(content),
      rewrittenContent: content,
      sourceName,
      originalUrl,
      categoryId,
      ...youtubeFields(formData),
      status,
      aiGenerated: false,
      publishedAt: status === "published" ? new Date() : null,
    },
  });

  if (status === "published") {
    await applyCategoryStockPhotoFallback(article.id);
  }

  revalidatePath("/admin/articles");
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  redirect("/admin/articles");
}

export async function updateArticle(id: string, formData: FormData) {
  await requireAdmin();

  const title = String(formData.get("title") ?? "").trim();
  const content = parseContent(String(formData.get("content") ?? ""));
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const sourceName = String(formData.get("sourceName") ?? "").trim();
  const originalUrl = String(formData.get("originalUrl") ?? "").trim();
  const status = formData.get("status") === "published" ? "published" : "draft";

  if (!title || !content || !sourceName || !originalUrl) {
    throw new Error("Моля, попълни всички задължителни полета.");
  }

  const existing = await prisma.article.findUnique({ where: { id } });

  await prisma.article.update({
    where: { id },
    data: {
      title,
      excerpt: deriveExcerpt(content),
      rewrittenContent: content,
      sourceName,
      originalUrl,
      categoryId,
      ...youtubeFields(formData),
      status,
      // A hidden article keeps its first publication date for when it returns.
      publishedAt:
        status === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
    },
  });

  if (status === "published") {
    await applyCategoryStockPhotoFallback(id);
  }

  revalidatePath("/admin/articles");
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  redirect("/admin/articles");
}

export async function publishArticle(id: string) {
  await requireAdmin();

  // Re-publishing an article that was already out keeps its original date, so
  // an older story does not jump to the top as today's news.
  const existing = await prisma.article.findUnique({ where: { id }, select: { publishedAt: true } });
  const article = await prisma.article.update({
    where: { id },
    data: { status: "published", publishedAt: existing?.publishedAt ?? new Date() },
  });

  await applyCategoryStockPhotoFallback(id);

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  revalidatePath(`/statia/${article.slug}`);
}

export async function unpublishArticle(id: string) {
  await requireAdmin();

  await prisma.article.update({
    where: { id },
    data: { status: "draft" },
  });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}

// Stock photos are shared across many articles -- deleting the underlying
// blob just because one article stopped using it would break every other
// article still pointing at the same URL. Skip the delete for those. Also
// skip anything not hosted on our own Blob storage (e.g. an Unsplash CDN
// URL) -- there's nothing of ours to delete, and it isn't a file we own.
async function deleteArticleImageBlob(url: string) {
  if (!url.includes(".public.blob.vercel-storage.com")) return;
  const isStock = await prisma.stockPhoto.findFirst({ where: { imageUrl: url }, select: { id: true } });
  if (isStock) return;
  await deleteImage(url);
}

async function replaceArticleImage(
  id: string,
  newUrl: string,
  attribution: { name: string | null; url: string | null; source?: string | null } = { name: null, url: null },
  takenFrom: { url: string | null; at: Date | null } = { url: null, at: null }
) {
  const existing = await prisma.article.findUnique({ where: { id }, select: { imageUrl: true } });

  // A new picture always replaces the old credit: stale attribution under
  // someone else's photo would be both wrong and a guideline violation. Only
  // a stock photo taken from Unsplash brings its own credit along.
  await prisma.article.update({
    where: { id },
    data: {
      imageUrl: newUrl,
      imageAttributionName: attribution.name,
      imageAttributionUrl: attribution.url,
      imageAttributionSource: attribution.source ?? null,
      imageSourceUrl: takenFrom.url,
      imageTakenAt: takenFrom.at,
    },
  });

  if (existing?.imageUrl) {
    await deleteArticleImageBlob(existing.imageUrl);
  }

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/");
}

export async function setArticleImageFromStock(id: string, stockImageUrl: string) {
  await requireAdmin();
  const stock = await prisma.stockPhoto.findFirst({
    where: { imageUrl: stockImageUrl },
    select: { attributionName: true, attributionUrl: true, attributionSource: true, sourceUrl: true, createdAt: true },
  });
  await replaceArticleImage(
    id,
    stockImageUrl,
    { name: stock?.attributionName ?? null, url: stock?.attributionUrl ?? null, source: stock?.attributionSource ?? null },
    { url: stock?.sourceUrl ?? null, at: stock?.sourceUrl ? stock.createdAt : null }
  );
}

// Photographer credit typed in by hand, e.g. for a Wikimedia Commons photo:
// author, link to the photo's page, licence and source. All empty = no credit.
export async function updateArticleImageCredit(id: string, formData: FormData) {
  await requireAdmin();
  const text = (name: string) => String(formData.get(name) ?? "").trim().slice(0, 200) || null;
  const url = text("creditUrl");
  if (url && !/^https?:\/\//i.test(url)) throw new Error("Линкът трябва да започва с https://");
  await prisma.article.update({
    where: { id },
    data: { imageAttributionName: text("creditName"), imageAttributionUrl: url, imageAttributionSource: text("creditSource") },
  });
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/statia/[slug]", "page");
  revalidatePath("/");
}

// Up to three figures written over the picture. Only numbers that are in the
// story itself: each value must appear in the text, so nothing is made up.
export async function updateArticleImageStats(id: string, formData: FormData) {
  await requireAdmin();
  const stats = [1, 2, 3]
    .map((n) => makeImageStat(formData.get(`stat${n}Value`), formData.get(`stat${n}Label`), formData.get(`stat${n}Source`)))
    .filter((stat): stat is ImageStat => stat !== null);
  if (stats.length > 0) {
    const article = await prisma.article.findUnique({ where: { id }, select: { rewrittenContent: true, title: true } });
    const missing = statMissingFromText(stats, `${article?.title ?? ""} ${article?.rewrittenContent ?? ""}`);
    if (missing) throw new Error(`Числото ${missing} го няма в текста на новината.`);
  }
  await prisma.article.update({
    where: { id },
    data: { imageStats: stats.length > 0 ? stats : Prisma.DbNull },
  });
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/statia/[slug]", "page");
  revalidatePath("/");
}

export type ImageActionState = { status: "idle" | "success" | "error"; message?: string };

// The file itself is uploaded directly from the browser to Blob storage
// (bypassing Vercel's ~4.5MB serverless request-body cap) -- this just
// records the resulting URL against the article.
export async function setArticleImageFromUpload(id: string, url: string) {
  await requireAdmin();
  await replaceArticleImage(id, url);
}

export async function setArticleImageFromUrl(
  id: string,
  _prevState: ImageActionState,
  formData: FormData
): Promise<ImageActionState> {
  await requireAdmin();

  const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();
  if (!sourceUrl) {
    return { status: "error", message: "Въведи URL адрес." };
  }

  // Wikimedia: author and licence go under the photo by themselves. Any other
  // site: its name, linking to it (removable in the credit fields). Either
  // way the link and the date are kept for the admin.
  let photo;
  try {
    photo = await fetchPhotoFromLink(sourceUrl);
  } catch (error) {
    return { status: "error", message: (error as Error).message };
  }

  // A photo he took from a link for a story is one he likes, so it is kept in
  // the stock pool for other stories without asking (decided 31.12.2026).
  // Wikimedia photos get the place in the headline and are then picked for its
  // stories by themselves. All others wait to be chosen by hand: a building
  // firm's photo shows one building, not the town.
  const kept = await prisma.stockPhoto.findFirst({
    where: { sourceUrl: photo.sourceUrl },
    select: { id: true, imageUrl: true, city: true },
  });
  const url = kept?.imageUrl ?? (await uploadImage({ bytes: photo.bytes, contentType: photo.contentType }, id));
  let place = kept?.city ?? null;
  if (kept) {
    await prisma.stockPhoto.update({ where: { id: kept.id }, data: { lastUsedAt: new Date() } });
  } else {
    const article = await prisma.article.findUnique({ where: { id }, select: { title: true } });
    const fromWikimedia = photo.credit.source?.includes("Wikimedia") ?? false;
    place = article && fromWikimedia ? findPlaceInHeadline(article.title) : null;
    await prisma.stockPhoto.create({
      data: {
        imageUrl: url,
        city: place,
        lastUsedAt: new Date(),
        attributionName: photo.credit.name,
        attributionUrl: photo.credit.url,
        attributionSource: photo.credit.source,
        sourceUrl: photo.sourceUrl,
      },
    });
  }
  await replaceArticleImage(id, url, photo.credit, { url: photo.sourceUrl, at: new Date() });
  revalidatePath("/admin/stock-photos");

  return { status: "success", message: `Запазена е и в „Stock снимки“${place ? ` (${place})` : ""}.` };
}

export async function generateArticleImage(
  id: string,
  _prevState: ImageActionState
): Promise<ImageActionState> {
  await requireAdmin();

  const article = await prisma.article.findUnique({
    where: { id },
    select: { title: true, excerpt: true },
  });
  if (!article) {
    return { status: "error", message: "Статията не е намерена." };
  }

  let image;
  try {
    image = await generateImageWithAI({ title: article.title, excerpt: article.excerpt ?? "" });
  } catch (error) {
    if (error instanceof ImageGenQuotaError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "AI генерирането се провали. Опитай пак." };
  }
  if (!image) {
    return { status: "error", message: "AI генерирането се провали. Опитай пак." };
  }

  const url = await uploadImage(image, id);
  await replaceArticleImage(id, url);

  return { status: "success" };
}

export async function removeArticleImage(id: string) {
  await requireAdmin();

  const existing = await prisma.article.findUnique({ where: { id }, select: { imageUrl: true } });
  await prisma.article.update({
    where: { id },
    data: {
      imageUrl: null,
      imageAttributionName: null,
      imageAttributionUrl: null,
      imageAttributionSource: null,
      imageSourceUrl: null,
      imageTakenAt: null,
    },
  });

  if (existing?.imageUrl) {
    await deleteArticleImageBlob(existing.imageUrl);
  }

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/");
}

// "Our own story" (imoti.news): shown without "по данни на …" and first in
// line to fill an empty place in the lead carousel.
export async function updateArticlePlacement(id: string, formData: FormData) {
  await requireAdmin();
  const isOriginal = formData.get("isOriginal") === "on";
  // Our own analysis is always first-hand (Google News, 23.12.2026).
  const firstHand = isOriginal || formData.get("firstHand") === "on";
  await prisma.article.update({ where: { id }, data: { isOriginal, firstHand } });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/");
}

// Lead carousel (lib/leads.ts): making a story a lead puts it first for two
// days; the others move down and the third drops out by itself.
export async function setArticleLead(id: string, on: boolean) {
  await requireAdmin();
  if (on) {
    const article = await prisma.article.findUnique({ where: { id }, select: { imageStats: true } });
    if (parseImageStats(article?.imageStats).length < LEAD_STATS) {
      throw new Error(`За водеща трябват ${LEAD_STATS} числа върху снимката.`);
    }
  }
  await prisma.article.update({ where: { id }, data: { heroSince: on ? new Date() : null } });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/");
}

export async function deleteArticle(id: string) {
  await requireAdmin();
  await prisma.article.delete({ where: { id } });
  revalidatePath("/admin/articles");
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}
