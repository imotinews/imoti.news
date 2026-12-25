import sharp from "sharp";
import widths from "@/lib/images/widths.json";
import { BLOB_HOST } from "@/lib/images/hosts";

// Our own pictures (Vercel Blob) in the size the page needs, as WebP. Only this
// one storage and only the widths the site uses; see src/lib/images/loader.ts.
const STORAGE = `https://${BLOB_HOST}/`;
const WIDTHS = [...widths.small, ...widths.device];
const YEAR = 60 * 60 * 24 * 365;

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const width = Number(new URL(request.url).searchParams.get("w"));
  if (!WIDTHS.includes(width)) return new Response("Непознат размер", { status: 400 });

  const original = new URL(path.map((part) => encodeURIComponent(decodeURIComponent(part))).join("/"), STORAGE);
  if (!original.href.startsWith(STORAGE)) return new Response(null, { status: 404 });
  const response = await fetch(original, { cache: "no-store" });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
    return new Response(null, { status: 404 });
  }

  try {
    const small = await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate() // phone photos carry their turn in the file
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
    // A stored picture never changes (a new one gets a new address): keep it for a year.
    return new Response(new Uint8Array(small), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": `public, max-age=${YEAR}, immutable`,
        "CDN-Cache-Control": `public, s-maxage=${YEAR}`,
      },
    });
  } catch (error) {
    console.error("snimka:", original.pathname, error);
    return Response.redirect(original.href, 302); // the full picture is better than none
  }
}
