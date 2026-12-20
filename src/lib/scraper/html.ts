import { JSDOM } from "jsdom";
import { fetchWithTimeout, readHtml } from "./fetch-with-timeout";
import type { FeedItem } from "./types";

const USER_AGENT = "imoti.news scraper (+https://imoti.news)";

const SKIP_PATH_PATTERNS = [
  "/tag/",
  "/tags/",
  "/category/",
  "/author/",
  "/search",
  "/login",
  "/register",
  "/user/",
  "/contact",
  "/about",
  "/rss",
  "javascript:",
  "mailto:",
];

function looksLikeArticleLink(href: string, baseOrigin: string): boolean {
  let url: URL;
  try {
    url = new URL(href, baseOrigin);
  } catch {
    return false;
  }

  if (url.origin !== baseOrigin) return false;
  const path = url.pathname.toLowerCase();
  if (path === "/" || path === "") return false;
  if (SKIP_PATH_PATTERNS.some((pattern) => path.includes(pattern))) return false;

  const hasDigitId = /\d{3,}/.test(path);
  const hasMultipleSegments = path.split("/").filter(Boolean).length >= 2;

  return hasDigitId || hasMultipleSegments;
}

export async function fetchListingLinks(listingUrl: string, limit = 10): Promise<FeedItem[]> {
  const response = await fetchWithTimeout(listingUrl, {
    headers: { "User-Agent": USER_AGENT },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch listing page: ${response.status}`);
  }

  const html = await readHtml(response);
  const dom = new JSDOM(html, { url: listingUrl });
  const baseOrigin = new URL(listingUrl).origin;

  const seen = new Set<string>();
  const items: FeedItem[] = [];

  // A listing URL may end in "#links=<CSS selector>" naming exactly the news
  // links on the page (e.g. "#links=.list-article a.title"), for sites whose
  // menus would otherwise look like articles. The fragment is never sent.
  const hash = new URL(listingUrl).hash;
  const scoped = hash.startsWith("#links=") ? decodeURIComponent(hash.slice("#links=".length)) : null;
  const anchors = dom.window.document.querySelectorAll(scoped ?? "a[href]") as unknown as HTMLAnchorElement[];

  for (const anchor of Array.from(anchors)) {
    const href = anchor.getAttribute("href");
    if (!href) continue;
    if (scoped ? new URL(href, baseOrigin).origin !== baseOrigin : !looksLikeArticleLink(href, baseOrigin)) continue;

    const url = new URL(href, baseOrigin).toString();
    if (seen.has(url)) continue;

    // A date inside the link (class "date") is not part of the title.
    const copy = anchor.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".date").forEach((el) => el.remove());
    const title = copy.textContent?.replace(/\s+/g, " ").trim();
    if (!title || title.length < 10) continue;

    seen.add(url);
    items.push({ url, title, publishedAt: null, summary: null });

    if (items.length >= limit) break;
  }

  return items;
}
