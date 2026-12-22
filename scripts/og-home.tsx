import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import { googleFont, OG_SIZE } from "../src/lib/og";

/*
 * Makes the picture shown when someone shares imoti.news itself (decided
 * 22.12.2026, variant A): the owner's photo of the Old Town of Plovdiv at
 * sunset, the masthead in the sky. Writes a ~100 KB JPEG next to the home
 * page, where Next.js picks it up as og:image for every page without its own.
 *
 *   npx tsx scripts/og-home.tsx
 *
 * Run again after changing public/og/stariya-grad.jpg (the crop below is
 * set for that 1280x573 photo).
 */
const size = OG_SIZE;
const OUT = join(process.cwd(), "src", "app", "(public)", "opengraph-image.jpg");

const MAST = "IMOTI.NEWS";
const SUB = "НОВИНИ ЗА ИМОТИ";

async function main() {
  const photo = await readFile(join(process.cwd(), "public", "og", "stariya-grad.jpg"));
  const [serif, sans] = await Promise.all([googleFont("Literata", 700, MAST), googleFont("Onest", 600, SUB)]);

  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#26282d" }}>
        {/* 1280x573 photo, enlarged and pushed left so the antenna on its left edge is cut off. */}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img
          src={`data:image/jpeg;base64,${photo.toString("base64")}`}
          width={1548}
          height={693}
          style={{ position: "absolute", left: -348, top: -54 }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundImage: "linear-gradient(180deg, rgba(10,12,16,0.55) 0%, rgba(10,12,16,0) 50%)",
          }}
        />
        <div style={{ position: "absolute", left: 64, top: 56, display: "flex", flexDirection: "column", color: "#fff" }}>
          <div style={{ fontFamily: "Literata", fontSize: 92, letterSpacing: "0.07em", lineHeight: 1, textShadow: "0 2px 12px rgba(0,0,0,0.35)" }}>
            {MAST}
          </div>
          <div style={{ fontFamily: "Onest", fontSize: 24, letterSpacing: "0.42em", marginTop: 16, textShadow: "0 2px 10px rgba(0,0,0,0.4)" }}>
            {SUB}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Literata", data: serif, weight: 700, style: "normal" },
        { name: "Onest", data: sans, weight: 600, style: "normal" },
      ],
    }
  );
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  await writeFile(OUT, jpg);
  console.log(`${OUT}: ${Math.round(jpg.length / 1024)} KB`);
}

main();
