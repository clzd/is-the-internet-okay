import type { Incident } from "../types";
import { FeedError, clip, iso, overlaps, type Parser } from "./common";

const DAY = 24 * 60 * 60 * 1000;

const decode = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .trim();

const tag = (item: string, name: string) => {
  const m = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : "";
};

/**
 * Azure status RSS. Each item is degraded. The feed has no end time, so an item
 * counts as open for 24 hours from its date, then as ended (marked as estimated).
 */
export const parseRss: Parser = (text, page, w) => {
  if (!/<rss[\s>]/.test(text) || !/<channel[\s>]/.test(text)) throw new FeedError("not RSS");
  const out: Incident[] = [];
  for (const [, item] of text.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)) {
    const start = Date.parse(tag(item, "pubDate"));
    if (!Number.isFinite(start)) throw new FeedError("bad pubDate");
    const guess = start + DAY;
    const end = guess > w.now ? null : guess;
    if (!overlaps(start, end, w)) continue;
    out.push({ title: clip(tag(item, "title") || "Azure status update"), level: "degraded", startedAt: iso(start), endedAt: end === null ? null : iso(end), url: tag(item, "link") || page, endEstimated: true });
  }
  return out;
};
