import type { Incident } from "../types";
import { FeedError, clip, iso, overlaps, parseJson, time, type Parser } from "./common";

type Raw = { begin?: string; end?: string | null; external_desc?: string; status_impact?: string; uri?: string };

const LEVEL: Record<string, Incident["level"]> = { SERVICE_OUTAGE: "down", SERVICE_DISRUPTION: "degraded" };

/** Google Cloud and Google Workspace `incidents.json`. SERVICE_INFORMATION is skipped. */
export const parseGoogle: Parser = (text, page, w) => {
  const body = parseJson(text);
  if (!Array.isArray(body)) throw new FeedError("not an array");
  const out: Incident[] = [];
  for (const i of body as Raw[]) {
    const level = LEVEL[i.status_impact ?? ""];
    if (!level) continue;
    let start: number, end: number | null;
    try {
      start = time(i.begin);
      end = i.end ? time(i.end) : null;
    } catch {
      continue; // one bad item does not blank the whole service
    }
    if (!overlaps(start, end, w)) continue;
    const title = cleanTitle(i.external_desc ?? "") || "Incident";
    const url = i.uri ? `${page.replace(/\/$/, "")}/${i.uri.replace(/^\//, "")}` : page;
    out.push({ title: clip(title), level, startedAt: iso(start), endedAt: end === null ? null : iso(end), url });
  }
  return out;
};

/** First line of the description, without markdown bold or a "Title:" / "Summary:" label. */
export function cleanTitle(desc: string): string {
  const line = desc.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return line.replace(/\*\*/g, "").replace(/^(title|summary|description)\s*:?\s*/i, "").trim();
}
