import type { Incident } from "../types";
import { FeedError, clip, iso, overlaps, parseJson, type Parser } from "./common";

type Raw = { date?: string | number; region_name?: string; service_name?: string; summary?: string; status?: string | number };

/**
 * AWS Health `currentevents`. AWS publishes no history, so only listed events show.
 * Status "0" is resolved and skipped. Every other event names one region, so it
 * counts as a minor notice: shown on the AWS row, never changing the headline
 * (decided 2026-12-10). The body is often UTF-16; fetchText decodes it first.
 */
export const parseAws: Parser = (text, page, w) => {
  const body = parseJson(text.replace(/^﻿/, ""));
  if (!Array.isArray(body)) throw new FeedError("not an array");
  const out: Incident[] = [];
  for (const i of body as Raw[]) {
    const start = Number(i.date) * 1000;
    if (!Number.isFinite(start) || start <= 0) throw new FeedError("bad date");
    if (String(i.status) === "0" || !overlaps(start, null, w)) continue;
    const what = [i.service_name, i.region_name ? `(${i.region_name})` : ""].filter(Boolean).join(" ");
    const title = [what, i.summary].filter(Boolean).join(": ") || "AWS event";
    out.push({ title: clip(title), level: "minor", startedAt: iso(start), endedAt: null, url: page });
  }
  return out;
};
