import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import { googleFont } from "../src/lib/og";
import { prisma } from "../src/lib/prisma";
import { uploadImage } from "../src/lib/images/store";
import { INFOGRAPHIC_PREFIX, isInfographic } from "../src/lib/images/infographic";

/*
 * An infographic for a story (decided 24.12.2026): the owner makes the
 * picture in Gemini with EMPTY panels and no text at all; this script writes
 * the real figures into the panels. The figures come from the checked draft,
 * never from the AI picture.
 *
 *   npx.cmd tsx scripts/infographic.tsx <spec.json> <out.jpg>
 *   npx.cmd tsx --env-file=.env scripts/infographic.tsx --attach <out.jpg> <article id>
 *     only after the finished picture was opened and every figure checked:
 *     uploads it as infografika-<id> (the site then draws nothing over it)
 *     and makes it the story's picture.
 *
 * spec.json:
 *   { "background": "drafts/snimki/novi/x.webp",
 *     "panels": [{ "x": 72, "y": 75, "w": 455, "h": 606 }, ...],   // in the picture's own pixels
 *     "items":  [{ "label": "ПЛОВДИВ", "value": "+8%", "note": "...", "accent": true }, ...],
 *     "footer": "Източник: НСИ, III тримесечие на 2026 г." }
 * items[0] goes into panels[0] (the big one), and so on. The script prints
 * every figure it wrote, for checking against the draft.
 */

type Panel = { x: number; y: number; w: number; h: number };
type Item = { label: string; value: string; note?: string; accent?: boolean };
type Spec = { background: string; panels: Panel[]; items: Item[]; footer?: string };

const INK = "#1d1b18";
const MUTED = "#5f574e";
const PETROL = "#007f9e";

async function attach(file: string, articleId: string) {
  const article = await prisma.article.findUniqueOrThrow({ where: { id: articleId }, select: { id: true, title: true } });
  const url = await uploadImage({ bytes: readFileSync(file), contentType: "image/jpeg" }, `${INFOGRAPHIC_PREFIX}-${article.id}`);
  if (!isInfographic(url)) throw new Error(`адресът не е разпознат като инфографика: ${url}`);
  await prisma.article.update({
    where: { id: article.id },
    data: { imageUrl: url, imageAttributionName: null, imageAttributionUrl: null },
  });
  console.log(`Инфографиката е картинка на „${article.title}“:\n  ${url}`);
}

async function main() {
  if (process.argv[2] === "--attach") {
    const [file, id] = process.argv.slice(3);
    if (!file || !id) throw new Error("--attach <out.jpg> <article id>");
    return attach(file, id).finally(() => prisma.$disconnect());
  }
  const [specPath, out] = process.argv.slice(2);
  if (!specPath || !out) throw new Error("npx.cmd tsx scripts/infographic.tsx <spec.json> <out.jpg>");
  const spec = JSON.parse(readFileSync(specPath, "utf8")) as Spec;
  if (spec.items.length > spec.panels.length) throw new Error(`${spec.items.length} числа, а полетата са ${spec.panels.length}`);

  const bg = sharp(spec.background);
  const { width = 0, height = 0 } = await bg.metadata();
  const bgPng = await bg.png().toBuffer();

  const allText = spec.items.map((i) => `${i.label}${i.value}${i.note ?? ""}`).join("") + (spec.footer ?? "") + "imoti.news";
  const [serif, sans, sansBold] = await Promise.all([
    googleFont("Literata", 700, allText),
    googleFont("Onest", 500, allText),
    googleFont("Onest", 700, allText),
  ]);

  const image = new ImageResponse(
    (
      <div style={{ width, height, display: "flex", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={`data:image/png;base64,${bgPng.toString("base64")}`} width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }} />
        {spec.items.map((item, i) => {
          const p = spec.panels[i];
          const big = i === 0;
          const pad = big ? 40 : 24;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: p.x,
                top: p.y,
                width: p.w,
                height: p.h,
                padding: pad,
                display: "flex",
                flexDirection: "column",
                justifyContent: big ? "center" : "space-between",
              }}
            >
              <div style={{ fontFamily: "OnestBold", fontSize: big ? 30 : 17, letterSpacing: 2, color: big ? PETROL : MUTED }}>
                {item.label}
              </div>
              <div
                style={{
                  fontFamily: "Literata",
                  fontSize: big ? 150 : 58,
                  lineHeight: 1,
                  marginTop: big ? 18 : 0,
                  color: item.accent ? PETROL : INK,
                }}
              >
                {item.value}
              </div>
              {item.note && (
                <div style={{ fontFamily: "Onest", fontSize: big ? 26 : 16, lineHeight: 1.3, marginTop: big ? 22 : 0, color: MUTED }}>
                  {item.note}
                </div>
              )}
              {big && spec.footer && (
                <div style={{ display: "flex", flexDirection: "column", marginTop: 48, fontFamily: "Onest", fontSize: 19, color: MUTED }}>
                  <div style={{ width: 60, height: 3, background: PETROL, marginBottom: 14 }} />
                  <div>{spec.footer}</div>
                  <div style={{ fontFamily: "OnestBold", color: INK, marginTop: 6, letterSpacing: 1 }}>imoti.news</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Literata", data: serif, weight: 700 },
        { name: "Onest", data: sans, weight: 500 },
        { name: "OnestBold", data: sansBold, weight: 700 },
      ],
    },
  );
  const jpg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 88 }).toBuffer();
  await writeFile(out, jpg);
  console.log(`Записано: ${out} (${Math.round(jpg.length / 1024)} KB)`);
  spec.items.forEach((item, i) => console.log(`  поле ${i + 1}: ${item.label} = ${item.value}${item.note ? ` (${item.note})` : ""}`));
}

main().catch((e) => {
  console.error("Грешка:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
