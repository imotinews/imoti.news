import { ImageResponse } from "next/og";
import { getPublishedBySlug } from "@/lib/queries";
import { googleFont, OG_SIZE } from "@/lib/og";

// Share picture for a story without its own photo (decided 22.12.2026,
// variant Б "тъмно"): the headline in large letters, so the person who gets
// the link sees what it is about. Stories with a photo share the photo.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getPublishedBySlug(slug);
  if (!article) return new Response("Няма такава новина", { status: 404 });

  const title = article.title;
  const category = (article.category?.name ?? "Новини").toUpperCase();
  const date = article.publishedAt
    ? article.publishedAt.toLocaleDateString("bg-BG", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Sofia" }).replace(/ г\.$/, "")
    : "";
  const mast = "IMOTI.NEWS";
  const titleSize = title.length > 95 ? 54 : title.length > 70 ? 60 : 66;

  const [serif, sansBold, sans] = await Promise.all([
    googleFont("Literata", 700, title + mast),
    googleFont("Onest", 700, category),
    googleFont("Onest", 400, date || " "),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#26282d",
          color: "#fff",
          padding: "64px 72px 48px",
        }}
      >
        <div style={{ fontFamily: "Onest", fontWeight: 700, fontSize: 24, letterSpacing: "0.12em", color: "#f0b9a0" }}>{category}</div>
        <div
          style={{
            fontFamily: "Literata",
            fontSize: titleSize,
            lineHeight: 1.12,
            marginTop: 22,
            lineClamp: 4,
            display: "block",
          }}
        >
          {title}
        </div>
        <div
          style={{
            marginTop: "auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "3px solid rgba(255,255,255,0.35)",
            paddingTop: 22,
          }}
        >
          <div style={{ fontFamily: "Literata", fontSize: 40, letterSpacing: "0.07em" }}>{mast}</div>
          <div style={{ fontFamily: "Onest", fontWeight: 400, fontSize: 22, color: "rgba(255,255,255,0.7)" }}>{date}</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Literata", data: serif, weight: 700, style: "normal" },
        { name: "Onest", data: sansBold, weight: 700, style: "normal" },
        { name: "Onest", data: sans, weight: 400, style: "normal" },
      ],
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    }
  );
}
