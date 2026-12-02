// Uploads checked AI illustrations to the stock library WITHOUT a category, so
// they are never attached automatically; stock-pick.ts chooses them by content.
//
//   npx tsx scripts/stock-add.ts drafts/snimki/manifest.json
//
// The manifest is a list of { "file", "category", "name", "description" },
// written after looking at every image. Uploaded files move to
// drafts/snimki/kacheni and are listed in drafts/snimki/katalog.json.
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import { prisma } from "../src/lib/prisma";
import { AI_IMAGE_PREFIX } from "../src/lib/images/ai-illustration";

process.loadEnvFile();

const ROOT = path.join("drafts", "snimki");
const CATALOG = path.join(ROOT, "katalog.json");
const DONE = path.join(ROOT, "kacheni");
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, [string, string]> = {
  ".jpg": ["jpg", "image/jpeg"],
  ".jpeg": ["jpg", "image/jpeg"],
  ".jfif": ["jpg", "image/jpeg"],
  ".png": ["png", "image/png"],
  ".webp": ["webp", "image/webp"],
};

type Entry = { file: string; category: string; name: string; description: string };

async function main() {
  const manifest = process.argv[2];
  if (!manifest) throw new Error("Ползване: stock-add.ts <manifest.json>");
  const entries: Entry[] = JSON.parse(readFileSync(manifest, "utf8").replace(/^﻿/, ""));
  const catalog = existsSync(CATALOG) ? JSON.parse(readFileSync(CATALOG, "utf8")) : [];
  mkdirSync(DONE, { recursive: true });

  for (const entry of entries) {
    const type = TYPES[path.extname(entry.file).toLowerCase()];
    if (!existsSync(entry.file) || !type) {
      console.log(`ПРОПУСНАТА ${entry.file}: няма такъв файл или форматът не се поддържа`);
      continue;
    }
    if (statSync(entry.file).size > MAX_BYTES) {
      console.log(`ПРОПУСНАТА ${entry.file}: над 8 MB`);
      continue;
    }
    const safe = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    const blob = await put(`${AI_IMAGE_PREFIX}/${safe || "image"}.${type[0]}`, readFileSync(entry.file), {
      access: "public",
      contentType: type[1],
      addRandomSuffix: true,
    });
    const photo = await prisma.stockPhoto.create({ data: { imageUrl: blob.url, categoryId: null } });
    catalog.push({
      id: photo.id,
      url: blob.url,
      category: entry.category,
      name: entry.name,
      description: entry.description,
      added: new Date().toISOString().slice(0, 10),
    });
    writeFileSync(CATALOG, JSON.stringify(catalog, null, 2), "utf8");
    renameSync(entry.file, path.join(DONE, `${photo.id}${path.extname(entry.file).toLowerCase()}`));
    console.log(`Качена: ${entry.name} (${entry.category})`);
  }
  console.log(`В каталога общо: ${catalog.length}`);
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => process.exit()));
