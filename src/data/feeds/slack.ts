import type { Incident } from "../types";
import { FeedError, clip, iso, overlaps, parseJson, time, type Parser } from "./common";

type Raw = { title?: string; type?: string; date_created?: string; url?: string };

const LEVEL: Record<string, Incident["level"]> = { incident: "degraded", outage: "down" };

/** Slack `api/v2.0.0/current`. Only active incidents are listed; notices are skipped. */
export const parseSlack: Parser = (text, page, w) => {
  const body = parseJson(text) as { active_incidents?: Raw[] };
  if (!body || typeof body !== "object" || !Array.isArray(body.active_incidents)) throw new FeedError("no active_incidents");
  const out: Incident[] = [];
  for (const i of body.active_incidents) {
    const level = LEVEL[i.type ?? ""];
    if (!level) continue;
    const start = time(i.date_created);
    if (!overlaps(start, null, w)) continue;
    out.push({ title: clip(i.title ?? "Slack incident"), level, startedAt: iso(start), endedAt: null, url: i.url || page });
  }
  return out;
};
