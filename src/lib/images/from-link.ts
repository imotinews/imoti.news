import { fetchImageFromUrl } from "@/lib/images/store";
import { fetchWikimediaPhoto, wikimediaFileTitle } from "@/lib/images/wikimedia";

// A photo taken from a link, with the credit that goes under it:
// - Wikimedia Commons / Wikipedia: author and licence, read from Wikimedia;
// - any other site (friends, building firms): the site's name, linking to it.
// The owner decides which sites he may take photos from (decided 17.12.2026);
// where it came from and when is kept with the photo either way.
export type LinkedPhoto = {
  bytes: Buffer;
  contentType: string;
  nameHint: string;
  sourceUrl: string;
  credit: { name: string; url: string; source: string | null };
};

export async function fetchPhotoFromLink(link: string): Promise<LinkedPhoto> {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new Error("Това не е линк. Трябва да започва с https://");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("Линкът трябва да започва с https://");

  const isWikimedia = /(^|\.)wikimedia\.org$|(^|\.)wikipedia\.org$/.test(url.hostname);
  if (isWikimedia) {
    if (!wikimediaFileTitle(link)) {
      throw new Error("Щракни върху самата снимка в Wikipedia и копирай нейния линк (в него пише File: или Файл:).");
    }
    const photo = await fetchWikimediaPhoto(link);
    return {
      bytes: photo.bytes,
      contentType: photo.contentType,
      nameHint: photo.fileTitle,
      sourceUrl: photo.pageUrl,
      credit: { name: photo.author, url: photo.pageUrl, source: photo.credit },
    };
  }

  const image = await fetchImageFromUrl(url.toString());
  if (!image) throw new Error("Не успях да извлека снимка от този адрес.");
  const site = url.hostname.replace(/^www\./, "");
  return {
    bytes: image.bytes,
    contentType: image.contentType,
    nameHint: site,
    sourceUrl: url.toString(),
    credit: { name: site, url: url.origin, source: null },
  };
}
