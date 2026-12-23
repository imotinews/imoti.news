// Puts written drafts into the admin as drafts. Never publishes. Each file is
// checked again first, and one that does not pass is not saved.
//
//   npx tsx scripts/save-draft.ts drafts/gotovi/a.txt drafts/gotovi/b.txt
//   npx tsx scripts/save-draft.ts --record drafts/gotovi/a.txt
//       only (re)writes the evidence record of an article already saved
//
// The draft header also needs:
//   category: <category slug>
//   inbox: <id of the collected item>
//   review: <what the second read corrected>   (any number of lines, optional)
//   replaces: <article id>   (optional: retell an existing article; its text is
//       replaced, it becomes a draft and keeps its address and publication date.
//       The original comes from fetch-old.ts and inbox: is the article id.)
//   image: <name>   (optional: one of the owner's own Plovdiv photos, by its
//       name in drafts/snimki/katalog.json, e.g. plovdiv-obshtina-sgrada. Only
//       those photos are accepted; without it the picture is chosen at publish.)
//   stat: <number> | <what it is> | <source>   (optional: a figure written over
//       the picture, e.g. "+15,5% | цени на жилищата за година | Евростат".
//       Up to three such lines. Each number must appear in the text, or the
//       draft is not saved.)
//   video: <YouTube link>   (optional: the story is about this video; it is
//       shown as a player on the story and listed in the Видео section. The
//       original for the check is the summary from video-summary.ts.)
//
// Every saved draft keeps an evidence record: source, link, check results,
// corrections and a copy of the original text as it was when it was read.
import { execFileSync } from "node:child_process";
import { makeImageStat, statMissingFromText, MAX_IMAGE_STATS, type ImageStat } from "../src/lib/image-stats";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { deriveExcerpt, generateUniqueSlug } from "../src/lib/article-helpers";
import { youtubeIdFrom, youtubeThumbnail } from "../src/lib/youtube";

const recordOnly = process.argv.includes("--record");

function findOriginal(id: string): string {
  const root = path.join("drafts", "inbox");
  for (const day of readdirSync(root).sort().reverse()) {
    const file = path.join(root, day, `${id}.txt`);
    if (existsSync(file)) return file;
  }
  throw new Error(`Няма запазен оригинал за ${id}.`);
}

// The owner's own Plovdiv photos sit in the stock pool without a section and
// are stored as stock/plovdiv-<name>-<time>.jpg. Nothing else can be chosen.
async function ownPlovdivPhoto(name: string): Promise<string> {
  if (!/^plovdiv-[a-z0-9-]+$/.test(name)) throw new Error(`Непозната снимка: ${name}`);
  const candidates = await prisma.stockPhoto.findMany({
    where: { categoryId: null, imageUrl: { contains: `/stock/${name}-` } },
    select: { imageUrl: true },
  });
  // Exact name only: "plovdiv-ploshtad-saedinenie" must not pick "...-panorama".
  const photo = candidates.find((c) => new RegExp(`/stock/${name}-\\d+\\.jpg$`).test(c.imageUrl));
  if (!photo) throw new Error(`Няма такава снимка в склада: ${name}`);
  return photo.imageUrl;
}

async function save(file: string) {
  const [head, ...blocks] = readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r/g, "").trim().split(/\n\s*\n/);
  const field = (name: string) => head.match(new RegExp(`^${name}:\\s*(.+)$`, "m"))?.[1].trim() ?? "";
  const [inbox, categorySlug, title] = [field("inbox"), field("category"), field("title")];
  if (!inbox || !categorySlug || !title) throw new Error("Липсва inbox:, category: или title: в черновата.");

  const original = findOriginal(inbox);
  let report: string;
  try {
    report = execFileSync(
      process.execPath,
      [path.join("node_modules", "tsx", "dist", "cli.mjs"), path.join("scripts", "check-article.ts"), file, "--original", original],
      { stdio: "pipe", encoding: "utf8" }
    );
  } catch {
    throw new Error("Не минава проверката. Пусни check-article.ts, за да видиш защо.");
  }
  const overlap = report.match(/Съвпадение с оригинала: ([\d.]+)%/)?.[1];
  const checks = report
    .split(/\r?\n/)
    .filter((line) => /^(OK|ВНИМАНИЕ)/.test(line))
    .map((line) => line.replace(/\s+/g, " ").trim());
  const originalText = readFileSync(original, "utf8").replace(/^(?:source|url):.*\r?\n/gm, "").trim();
  const review = [...head.matchAll(/^review:\s*(.+)$/gm)].map((m) => m[1].trim());
  const evidenceFor = (sourceName: string, sourceUrl: string, recordedAt: Date) =>
    JSON.stringify({
      writer: "claude",
      sourceName,
      sourceUrl,
      recordedAt: recordedAt.toISOString(),
      overlapWithOriginal: overlap ? Number(overlap) / 100 : null,
      checks,
      review,
      originalText,
    });

  const content = blocks.map((b) => b.trim()).filter(Boolean).join("\n");
  const imageName = field("image");
  const imageUrl = imageName ? await ownPlovdivPhoto(imageName) : undefined;
  // Up to three "stat: number | what | source" lines; every number must be in the text.
  const stats = [...head.matchAll(/^stat:\s*(.+)$/gm)]
    .map((m) => {
      const [value, label, source] = m[1].split("|").map((part) => part.trim());
      return makeImageStat(value, label, source);
    })
    .filter((stat): stat is ImageStat => stat !== null)
    .slice(0, MAX_IMAGE_STATS);
  const missingStat = statMissingFromText(stats, `${title} ${content}`);
  if (missingStat) throw new Error(`stat: числото ${missingStat} го няма в текста`);
  const statData = stats.length > 0 ? { imageStats: stats } : {};
  const videoField = field("video");
  const youtubeId = youtubeIdFrom(videoField);
  if (videoField && !youtubeId) throw new Error(`video: не е YouTube линк (${videoField})`);
  const imageData = {
    ...(imageUrl ? { imageUrl, imageAttributionName: null, imageAttributionUrl: null } : {}),
    // A video story uses the video's own still in lists, unless a photo was chosen.
    ...(youtubeId ? { youtubeId, ...(imageUrl ? {} : { imageUrl: youtubeThumbnail(youtubeId) }) } : {}),
    ...statData,
  };

  const replaces = field("replaces");
  if (replaces) {
    const [old, newCategory] = await Promise.all([
      prisma.article.findUnique({
        where: { id: replaces },
        select: { status: true, title: true, excerpt: true, rewrittenContent: true, originalUrl: true, sourceName: true, legacyContent: true },
      }),
      prisma.category.findUnique({ where: { slug: categorySlug } }),
    ]);
    if (!old) throw new Error("Статията за преразказване не е намерена.");
    // A published article is never taken off the site by a rewrite.
    if (old.status === "published") throw new Error("Статията е публикувана и не се променя.");
    if (!newCategory) throw new Error(`Няма категория ${categorySlug}.`);
    await prisma.article.update({
      where: { id: replaces },
      data: {
        title,
        excerpt: deriveExcerpt(content),
        rewrittenContent: content,
        categoryId: newCategory.id,
        status: "draft",
        aiGenerated: true,
        // The first version is kept, so the change can be undone.
        legacyContent:
          old.legacyContent ??
          JSON.stringify({ title: old.title, excerpt: old.excerpt, rewrittenContent: old.rewrittenContent }),
        evidence: evidenceFor(old.sourceName, old.originalUrl, new Date()),
        ...imageData,
      },
    });
    console.log(`Преразказана (чернова): ${title}\n  https://imoti.news/admin/articles/${replaces}`);
    return;
  }

  const [claim, category] = await Promise.all([
    prisma.scrapedUrl.findUnique({ where: { id: inbox }, include: { source: true } }),
    prisma.category.findUnique({ where: { slug: categorySlug } }),
  ]);
  if (!claim?.source) throw new Error("Събраният запис не е намерен.");
  if (!category) throw new Error(`Няма категория ${categorySlug}.`);
  const existing = await prisma.article.findFirst({
    where: { originalUrl: claim.url },
    select: { id: true, createdAt: true },
  });
  if (recordOnly) {
    if (!existing) throw new Error("Няма записана новина от този линк.");
    await prisma.article.update({
      where: { id: existing.id },
      data: { evidence: evidenceFor(claim.source.name, claim.url, existing.createdAt) },
    });
    console.log(`Записани доказателства: ${title}`);
    return;
  }
  if (existing) throw new Error("Вече има новина от този линк.");

  // Links Ivaylo forwards are filed under a "sent by Ivaylo" source; the
  // byline must name the real publisher, from the draft's source: line.
  const sourceName = claim.source.name.startsWith("Изпратено от") && field("source") ? field("source") : claim.source.name;
  const article = await prisma.article.create({
    data: {
      slug: await generateUniqueSlug(title),
      title,
      excerpt: deriveExcerpt(content),
      rewrittenContent: content,
      originalUrl: claim.url,
      sourceName,
      sourceId: claim.sourceId,
      // Google News (23.12.2026): first-hand when the source itself is one, or the
      // draft says so (a report, a press release to office@, an official site).
      firstHand: claim.source.primary || /^да$/i.test(field("firsthand")),
      categoryId: category.id,
      status: "draft",
      aiGenerated: true,
      evidence: evidenceFor(sourceName, claim.url, new Date()),
      ...imageData,
    },
  });
  await prisma.scrapedUrl.update({ where: { id: inbox }, data: { status: "created", articleId: article.id } });
  console.log(`Чернова: ${title}${imageName ? ` (снимка: ${imageName})` : ""}\n  https://imoti.news/admin/articles/${article.id}`);
}

async function main() {
  const files = process.argv.slice(2).filter((arg) => arg !== "--record");
  if (files.length === 0) throw new Error("Кажи кои файлове да запиша.");
  for (const file of files) {
    await save(file).catch((error) => {
      console.log(`НЕ Е ЗАПИСАНА ${file}: ${(error as Error).message}`);
      process.exitCode = 1;
    });
  }
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 2;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit();
  });
