import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import { googleFont } from "../src/lib/og";
import { prisma } from "../src/lib/prisma";
import { uploadImage } from "../src/lib/images/store";
import { CAROUSEL_PREFIX, INFOGRAPHIC_PREFIX, isCarouselInfographic, isInfographic } from "../src/lib/images/infographic";

/*
 * An infographic for a story (rules of 24–25.12.2026, see DESIGN.md).
 *
 * The owner gives ONE picture: a clean scene with no text and no panels
 * (from Gemini, or a real photo). This script draws the cards itself, always
 * in the site's fonts and colours, and makes two pictures from it:
 *
 *   <out>.jpg          the full infographic, all the figures: only inside the story
 *   <out>-karusel.jpg  for the carousel and lists: the top half left free for
 *                      the headline the site writes there (as on any photo),
 *                      3-4 large cards along the bottom, nothing near the edges
 *
 * The figures come from the checked draft, never from the AI picture.
 *
 *   npx.cmd tsx scripts/infographic.tsx <spec.json> <out.jpg>
 *   npx.cmd tsx --env-file=.env scripts/infographic.tsx --attach <out.jpg> <article id>
 *     only after both pictures were opened and every figure checked:
 *     the full one goes into articles.infographic_url, the carousel one
 *     becomes the story's picture (imageUrl).
 *
 * spec.json:
 *   { "scene": "drafts/snimki/novi/x.webp",                       // no text, no panels
 *     "items":    [{ "label": "ПЛОВДИВ", "value": "+8%", "note": "...", "accent": true }, ...],  // 2-13, first = the big card
 *     "carousel": [{ "label": "ПЛОВДИВ", "value": "+8%", "note": "по сделки, за година" }, ...],  // 3-4
 *     "footer": "Източник: НСИ, III тримесечие на 2026 г." }
 */

type Item = { label: string; value: string; note?: string; accent?: boolean };
type Spec = { scene: string; items: Item[]; carousel: Item[]; footer?: string };
type Fonts = { serif: ArrayBuffer; sans: ArrayBuffer; sansBold: ArrayBuffer };

const W = 1344;
const H = 756;
const INK = "#1d1b18";
const MUTED = "#5f574e";
const PETROL = "#007f9e";
const CARD = {
  background: "rgba(251,248,243,0.95)",
  border: "1.5px solid rgba(29,27,24,0.55)",
  borderRadius: 18,
  boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
};

const carouselPath = (out: string) => out.replace(/\.jpe?g$/i, "") + "-karusel.jpg";

type CardProps = {
  item: Item;
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
  label: number;
  note: number;
  big?: boolean;
  footer?: string;
};

function Card({ item, x, y, w, h, value, label, note, big, footer }: CardProps) {
  const pad = Math.round(Math.min(w, h) * (big ? 0.09 : 0.12));
  return (
    <div
      style={{
        ...CARD,
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        padding: pad,
        display: "flex",
        flexDirection: "column",
        justifyContent: big ? "center" : "space-between",
      }}
    >
      <div style={{ fontFamily: "OnestBold", fontSize: label, letterSpacing: 2, color: big || item.accent ? PETROL : MUTED }}>
        {item.label}
      </div>
      <div style={{ fontFamily: "Literata", fontSize: value, lineHeight: 1, marginTop: big ? 18 : 0, color: item.accent ? PETROL : INK }}>
        {item.value}
      </div>
      {item.note ? (
        <div style={{ fontFamily: "Onest", fontSize: note, lineHeight: 1.3, marginTop: big ? 22 : 0, color: MUTED }}>{item.note}</div>
      ) : (
        <div style={{ display: "flex" }} />
      )}
      {big && footer && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44, fontFamily: "Onest", fontSize: 19, color: MUTED }}>
          <div style={{ width: 60, height: 3, background: PETROL, marginBottom: 14 }} />
          <div>{footer}</div>
          <div style={{ fontFamily: "OnestBold", color: INK, marginTop: 6, letterSpacing: 1 }}>imoti.news</div>
        </div>
      )}
    </div>
  );
}

// Full infographic: the first figure in a big card on the left, the rest in
// a grid on the right.
function fullLayout(spec: Spec) {
  const m = 56;
  const gap = 24;
  const bigW = 440;
  const top = 64;
  const height = H - 2 * top;
  const rest = spec.items.slice(1);
  const cols = rest.length <= 4 ? 2 : rest.length <= 9 ? 3 : 4;
  const rows = Math.ceil(rest.length / cols);
  const x0 = m + bigW + gap + 4;
  const cw = (W - m - x0 - (cols - 1) * gap) / cols;
  const ch = (height - (rows - 1) * gap) / rows;
  const value = Math.round(Math.min(58, cw / 5.2, ch / 3.1));
  return [
    <Card key="big" item={spec.items[0]} x={m} y={top} w={bigW} h={height} value={150} label={30} note={26} big footer={spec.footer} />,
    ...rest.map((item, i) => (
      <Card
        key={i}
        item={item}
        x={x0 + (i % cols) * (cw + gap)}
        y={top + Math.floor(i / cols) * (ch + gap)}
        w={cw}
        h={ch}
        value={value}
        label={Math.round(value * 0.3)}
        note={Math.round(value * 0.29)}
      />
    )),
  ];
}

// Carousel picture: the top 55% free (the site writes the headline there),
// the cards in one row along the bottom, away from the edges the frame may cut.
function carouselLayout(spec: Spec) {
  const m = 64;
  const gap = 24;
  const n = spec.carousel.length;
  const top = Math.round(H * 0.55);
  const h = H - 70 - top;
  const w = (W - 2 * m - (n - 1) * gap) / n;
  const value = n === 3 ? 76 : 64;
  return spec.carousel.map((item, i) => (
    <Card key={i} item={item} x={m + i * (w + gap)} y={top} w={w} h={h} value={value} label={20} note={21} />
  ));
}

async function render(sceneData: string, cards: React.ReactNode[], fonts: Fonts) {
  const image = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={sceneData} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
        {cards}
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Literata", data: fonts.serif, weight: 700 },
        { name: "Onest", data: fonts.sans, weight: 500 },
        { name: "OnestBold", data: fonts.sansBold, weight: 700 },
      ],
    },
  );
  return sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 88 }).toBuffer();
}

async function attach(file: string, articleId: string) {
  const carousel = carouselPath(file);
  const article = await prisma.article.findUniqueOrThrow({ where: { id: articleId }, select: { id: true, title: true } });
  const url = await uploadImage({ bytes: readFileSync(file), contentType: "image/jpeg" }, `${INFOGRAPHIC_PREFIX}-${article.id}`);
  const carouselUrl = await uploadImage({ bytes: readFileSync(carousel), contentType: "image/jpeg" }, `${CAROUSEL_PREFIX}-${article.id}`);
  if (!isInfographic(url) || !isCarouselInfographic(carouselUrl)) throw new Error(`адресите не са разпознати: ${url} ${carouselUrl}`);
  await prisma.article.update({
    where: { id: article.id },
    data: {
      infographicUrl: url,
      imageUrl: carouselUrl,
      imageAttributionName: null,
      imageAttributionUrl: null,
      imageAttributionSource: null,
    },
  });
  console.log(`„${article.title}“\n  статията: ${url}\n  въртележката и списъците: ${carouselUrl}`);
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
  if (!spec.scene) throw new Error('няма "scene": чиста картина без надписи и без полета');
  if (spec.items.length < 2 || spec.items.length > 13) throw new Error(`за статията трябват 2–13 числа, а са ${spec.items.length}`);
  if (!spec.carousel || spec.carousel.length < 3 || spec.carousel.length > 4) {
    throw new Error('за въртележката трябват 3 или 4 числа ("carousel")');
  }

  const scene = await sharp(spec.scene).resize(W, H, { fit: "cover" }).png().toBuffer();
  const sceneData = `data:image/png;base64,${scene.toString("base64")}`;
  const all = [...spec.items, ...spec.carousel];
  const allText = all.map((i) => `${i.label}${i.value}${i.note ?? ""}`).join("") + (spec.footer ?? "") + "imoti.news";
  const [serif, sans, sansBold] = await Promise.all([
    googleFont("Literata", 700, allText),
    googleFont("Onest", 500, allText),
    googleFont("Onest", 700, allText),
  ]);
  const fonts = { serif, sans, sansBold };

  await writeFile(out, await render(sceneData, fullLayout(spec), fonts));
  await writeFile(carouselPath(out), await render(sceneData, carouselLayout(spec), fonts));
  console.log(`Статията: ${out}\nВъртележката: ${carouselPath(out)}`);
  spec.items.forEach((item, i) => console.log(`  статия ${i + 1}: ${item.label} = ${item.value}${item.note ? ` (${item.note})` : ""}`));
  spec.carousel.forEach((item, i) => console.log(`  въртележка ${i + 1}: ${item.label} = ${item.value}${item.note ? ` (${item.note})` : ""}`));
}

main().catch((e) => {
  console.error("Грешка:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
