import Parser from "rss-parser";
import { waitForDomainSlot } from "./fetch-with-timeout";
import type { FeedItem } from "./types";

// Some feeds (e.g. vestnikstroitel.bg) skip the standard <link> tag entirely
// and put the article URL in a non-standard <url> tag instead. rss-parser
// only recognizes <link> by default, so we pull <url> in as a custom field
// and fall back to it when <link> is missing.
type CustomItem = { url?: string };

const parser: Parser<object, CustomItem> = new Parser({
  headers: { "User-Agent": "imoti.news scraper (+https://imoti.news)" },
  timeout: 15000,
  customFields: {
    item: ["url"],
  },
});

// The BNB feed is served over https but lists its links as http://, and its port 80
// does not answer (24.12.2026). A link on the feed's own host follows the feed's https.
function sameHostHttps(link: string, feedUrl: string): string {
  try {
    const l = new URL(link);
    const f = new URL(feedUrl);
    if (l.protocol === "http:" && f.protocol === "https:" && l.host === f.host) l.protocol = "https:";
    return l.toString();
  } catch {
    return link;
  }
}

export async function fetchRssItems(feedUrl: string, limit = 10): Promise<FeedItem[]> {
  await waitForDomainSlot(feedUrl);
  const feed = await parser.parseURL(feedUrl);

  return (feed.items ?? [])
    .map((item) => ({ ...item, resolvedUrl: item.link || item.url }))
    .filter((item) => item.resolvedUrl)
    .slice(0, limit)
    .map((item) => ({
      url: sameHostHttps(item.resolvedUrl as string, feedUrl),
      title: (item.title ?? "").trim(),
      publishedAt: item.isoDate ? new Date(item.isoDate) : null,
      summary: item.contentSnippet?.trim() || item.summary?.trim() || null,
      author: item.creator?.trim() || null,
    }));
}
