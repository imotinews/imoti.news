// YouTube helpers for the Видео section (decided 21.12.2026).

// The 11-character id from any usual YouTube address (watch, youtu.be,
// shorts, embed, live), or null.
export function youtubeIdFrom(input: string | null | undefined): string | null {
  if (!input) return null;
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  try {
    const url = new URL(text);
    if (!/(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$|^youtu\.be$/.test(url.hostname)) return null;
    const fromQuery = url.searchParams.get("v");
    if (fromQuery && /^[\w-]{11}$/.test(fromQuery)) return fromQuery;
    const fromPath = url.pathname.match(/^\/(?:shorts\/|embed\/|live\/)?([\w-]{11})(?:\/|$)/)?.[1];
    return fromPath ?? null;
  } catch {
    return null;
  }
}

// The video's own still, used as the story's picture in lists and cards.
export const youtubeThumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
