import type { Incident } from "../types";
import { FeedError, clip, iso, overlaps, parseJson, time, type Parser } from "./common";

type Raw = { name?: string; impact?: string; started_at?: string | null; created_at?: string; resolved_at?: string | null; shortlink?: string };

const LEVEL: Record<string, Incident["level"]> = { minor: "minor", major: "degraded", critical: "down" };

/** Atlassian Statuspage `/api/v2/incidents.json`. Maintenance and "none" impact are skipped. */
export const parseStatuspage: Parser = (text, page, w) => {
  const body = parseJson(text) as { incidents?: Raw[] };
  if (!body || !Array.isArray(body.incidents)) throw new FeedError("no incidents array");
  const out: Incident[] = [];
  for (const i of body.incidents) {
    const level = LEVEL[i.impact ?? ""];
    if (!level) continue;
    let start: number, end: number | null;
    try {
      start = time(i.started_at || i.created_at);
      end = i.resolved_at ? time(i.resolved_at) : null;
    } catch {
      continue; // one bad item does not blank the whole service
    }
    if (!overlaps(start, end, w)) continue;
    out.push({ title: clip(i.name ?? "Incident"), level, startedAt: iso(start), endedAt: end === null ? null : iso(end), url: i.shortlink || page });
  }
  return out;
};
