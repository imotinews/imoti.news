import { put, del } from "@vercel/blob";
import { GoogleGenAI, Modality } from "@google/genai";

type ImageBytes = { bytes: Buffer; contentType: string };

const MAX_BYTES = 8 * 1024 * 1024; // 8MB — plenty for a news photo, keeps uploads/pages light

export async function uploadImage(image: ImageBytes, filenameHint: string): Promise<string> {
  const extension = image.contentType.split("/")[1] ?? "jpg";
  const safeName = filenameHint.replace(/[^a-z0-9-]/gi, "-").slice(0, 60);
  const blob = await put(`articles/${safeName}-${Date.now()}.${extension}`, image.bytes, {
    access: "public",
    contentType: image.contentType,
  });
  return blob.url;
}

export async function deleteImage(url: string): Promise<void> {
  await del(url).catch(() => {
    // Best-effort -- an orphaned blob costs nothing to leave behind, but a
    // thrown delete error shouldn't block the admin action that called this.
  });
}

// Picture candidates on a page, best first: the share image, then the
// photos in the page itself (lazy-loaded ones too), without logos and icons.
function imageCandidates(html: string): string[] {
  const found: string[] = [];
  const share =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ??
    html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
  if (share) found.push(share[1]);

  for (const tag of html.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = tag[0];
    const pick = (name: string) => attrs.match(new RegExp(`\\s${name}=["']([^"']+)["']`, "i"))?.[1];
    let src = pick("data-lazy-src") ?? pick("data-src") ?? pick("srcset")?.split(/\s/)[0] ?? pick("src");
    if (!src || src.startsWith("data:")) continue;
    // Next.js pictures: /_next/image?url=<the real picture>&w=...
    const nextImage = src.match(/\/_next\/image\?url=([^&]+)/);
    if (nextImage) src = decodeURIComponent(nextImage[1]);
    if (/logo|icon|sprite|avatar|flag|banner|pixel|upgrade|badge|button|\.svg|\.gif/i.test(src)) continue;
    found.push(src.replace(/&amp;/g, "&"));
  }
  return [...new Set(found)];
}

const HEADERS = { "User-Agent": "imoti.news (+https://imoti.news)" };
const MIN_PHOTO_BYTES = 30 * 1024; // smaller is an icon or a thumbnail, not a photo

async function downloadImage(url: string, minBytes: number): Promise<ImageBytes | null> {
  const response = await fetch(url, { headers: HEADERS }).catch(() => null);
  if (!response || !response.ok) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/") || contentType.includes("svg")) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_BYTES || buffer.byteLength < minBytes) return null;
  return { bytes: buffer, contentType: contentType.split(";")[0] };
}

// Accepts either a direct image URL or a webpage URL: the share image first,
// otherwise the first real photo on the page (up to six are tried).
export async function fetchImageFromUrl(sourceUrl: string): Promise<ImageBytes | null> {
  const initial = await fetch(sourceUrl, { headers: HEADERS }).catch(() => null);
  if (!initial || !initial.ok) return null;

  const contentType = initial.headers.get("content-type") ?? "";
  if (contentType.startsWith("image/")) {
    const buffer = Buffer.from(await initial.arrayBuffer());
    if (buffer.byteLength > MAX_BYTES) return null;
    return { bytes: buffer, contentType: contentType.split(";")[0] };
  }
  if (!contentType.includes("text/html")) return null;

  const html = await initial.text();
  for (const candidate of imageCandidates(html).slice(0, 6)) {
    let absoluteUrl: string;
    try {
      absoluteUrl = new URL(candidate, sourceUrl).toString();
    } catch {
      continue;
    }
    const image = await downloadImage(absoluteUrl, MIN_PHOTO_BYTES);
    if (image) return image;
  }
  return null;
}

// The free Gemini tier has a hard 0-request quota for image-generation
// models (confirmed by testing, not a transient rate limit) -- surface
// that plainly instead of a generic failure.
export class ImageGenQuotaError extends Error {}

export async function generateImageWithAI(input: {
  title: string;
  excerpt: string;
}): Promise<ImageBytes | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const client = new GoogleGenAI({ apiKey });

  const prompt = `Създай реалистична, редакционна новинарска снимка (photojournalism style, не илюстрация/рисунка) за статия за българския пазар на недвижими имоти със заглавие: "${input.title}". ${input.excerpt ? `Контекст: ${input.excerpt}` : ""} Без текст и надписи в снимката.`;

  let response;
  try {
    response = await client.models.generateContent({
      model: "gemini-3.1-flash-image",
      contents: prompt,
      config: { responseModalities: [Modality.IMAGE] },
    });
  } catch (error) {
    const message = (error as Error).message ?? "";
    if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
      throw new ImageGenQuotaError(
        "AI генерирането на снимки изисква платен Gemini план (безплатният план няма достъп до image модела)."
      );
    }
    throw error;
  }

  const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  const inlineData = part?.inlineData;
  if (!inlineData?.data) return null;

  return {
    bytes: Buffer.from(inlineData.data, "base64"),
    contentType: inlineData.mimeType ?? "image/png",
  };
}
