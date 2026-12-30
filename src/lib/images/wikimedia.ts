// Reads a photo from Wikimedia Commons / Wikipedia by its link: the file, its
// author and licence. Only free licences that allow use on a site with ads
// are accepted (CC BY, CC BY-SA, CC0, public domain); anything else is refused
// with the reason, so a photo is never used against its licence by mistake.

const USER_AGENT = "imoti.news/1.0 (https://imoti.news)";

export type WikimediaPhoto = {
  bytes: Buffer;
  contentType: string;
  fileTitle: string;
  author: string;
  pageUrl: string;
  credit: string; // "CC BY-SA 4.0, Wikimedia Commons"
};

// "File:Plovdiv_Main_Street.jpg" from any of the usual link shapes.
export function wikimediaFileTitle(link: string): { title: string; apiHost: string } | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  const host = url.hostname;
  if (!/(^|\.)wikimedia\.org$|(^|\.)wikipedia\.org$/.test(host)) return null;
  const full = decodeURIComponent(url.pathname + url.hash);

  // Wikimedia serves its files from two addresses: upload. and, for the smaller sizes, thumb.
  const isFileHost = host === "upload.wikimedia.org" || host === "thumb.wikimedia.org";
  const named = full.match(/(?:File|Файл|Image|Картинка):([^#?]+)/i);
  if (named) {
    const apiHost = isFileHost ? "commons.wikimedia.org" : host;
    return { title: `File:${named[1].replace(/_/g, " ").trim()}`, apiHost };
  }
  // https://upload.wikimedia.org/wikipedia/commons/a/ab/Name.jpg (or /thumb/.../1280px-Name.jpg)
  const upload = full.match(/\/wikipedia\/([^/]+)\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/);
  if (isFileHost && upload) {
    const project = upload[1];
    const apiHost = project === "commons" ? "commons.wikimedia.org" : `${project}.wikipedia.org`;
    return { title: `File:${upload[2].replace(/_/g, " ")}`, apiHost };
  }
  return null;
}

function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Licence code from Wikimedia (e.g. "cc-by-sa-4.0", "cc0", "pd") -> text for
// the caption, or null when the licence is not one we may use.
function allowedLicence(code: string, shortName: string): string | null {
  const c = code.toLowerCase();
  if (/(^|-)(nc|nd)(-|$)/.test(c) || /\b(nc|nd)\b/i.test(shortName)) return null;
  if (c === "cc0" || c.startsWith("cc0")) return "CC0";
  if (c === "pd" || c.startsWith("pd-") || /public domain/i.test(shortName)) return "обществено достояние";
  if (/^cc-by(-sa)?-\d/.test(c)) return shortName || c.toUpperCase();
  return null;
}

type ImageInfo = {
  url: string;
  thumburl?: string;
  mime: string;
  descriptionurl: string;
  extmetadata?: Record<string, { value: string } | undefined>;
};

export async function fetchWikimediaPhoto(link: string): Promise<WikimediaPhoto> {
  const parsed = wikimediaFileTitle(link);
  if (!parsed) {
    throw new Error("Това не е линк към снимка в Wikimedia Commons или Wikipedia (трябва да съдържа File: или Файл:).");
  }

  const params = new URLSearchParams({
    action: "query",
    titles: parsed.title,
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "1600",
    format: "json",
    formatversion: "2",
  });
  const response = await fetch(`https://${parsed.apiHost}/w/api.php?${params}`, {
    headers: { "User-Agent": USER_AGENT },
  }).catch(() => null);
  if (!response?.ok) throw new Error("Wikimedia не отговаря. Опитай пак след малко.");

  const data = (await response.json().catch(() => null)) as {
    query?: { pages?: { missing?: boolean; imageinfo?: ImageInfo[] }[] };
  } | null;
  const info = data?.query?.pages?.[0]?.imageinfo?.[0];
  if (!info) throw new Error("Не намирам тази снимка в Wikimedia.");
  if (!/^image\/(jpeg|png|webp)$/.test(info.mime)) throw new Error("Това не е снимка (JPG, PNG или WEBP).");

  const meta = info.extmetadata ?? {};
  if (meta.NonFree?.value === "true") throw new Error("Снимката не е със свободен лиценз (fair use). Не може.");
  const licence = allowedLicence(meta.License?.value ?? "", plainText(meta.LicenseShortName?.value ?? ""));
  if (!licence) {
    const name = plainText(meta.LicenseShortName?.value ?? "") || "непознат";
    throw new Error(`Лицензът е „${name}“. Взимаме само CC BY, CC BY-SA, CC0 и обществено достояние.`);
  }

  const author = plainText(meta.Artist?.value ?? "").slice(0, 120) || "неизвестен автор";
  const fileUrl = info.thumburl ?? info.url;
  const image = await fetch(fileUrl, { headers: { "User-Agent": USER_AGENT } }).catch(() => null);
  if (!image?.ok) throw new Error("Не успях да сваля снимката от Wikimedia.");
  const bytes = Buffer.from(await image.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) throw new Error("Снимката е твърде голяма (над 8 MB).");

  return {
    bytes,
    contentType: image.headers.get("content-type")?.split(";")[0] ?? info.mime,
    fileTitle: parsed.title.replace(/^File:/, ""),
    author,
    pageUrl: info.descriptionurl,
    credit: `${licence}, Wikimedia Commons`,
  };
}
