import type { Outage } from "../types";
import { FeedError, iso, overlaps, parseJson, type Window } from "../feeds/common";

export const IODA_API = "https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events";
export const IODA_PAGE = "https://ioda.inetintel.cc.gatech.edu";

/** Filters, set from the 2026-12-10 capture (see SPEC.md, Live data). */
export const IODA_RULES = {
  /** Data sources we trust for a country outage. The darknet telescope (merit-nt) is too noisy. */
  datasources: ["bgp", "ping-slash24", "gtr"],
  /** Low scores are small dips. In the capture, 5000 kept 10 of 230 events, including Paraguay and French Polynesia, which Radar also saw. */
  minScore: 5000,
  /** Longer events are shifts in the baseline, not outages. */
  maxHours: 72,
  /** When this many countries share one start time on one data source, it is a collector glitch, not an outage. */
  glitchCountries: 5,
};

export const iodaUrl = (w: Window) =>
  `${IODA_API}?from=${Math.floor(w.start / 1000)}&until=${Math.floor(w.now / 1000)}&entityType=country`;

type Raw = { location?: string; location_name?: string; start?: number; duration?: number; datasource?: string; score?: number };

/** IODA country level outage events. IODA has no nationwide flag, so every row is degraded. */
export function parseIoda(text: string, w: Window, fetchedAt: string): Outage[] {
  const body = parseJson(text) as { data?: Raw[] };
  if (!body || !Array.isArray(body.data)) throw new FeedError("no data array");
  const shared = new Map<string, number>();
  for (const e of body.data) {
    const k = `${e.datasource}@${e.start}`;
    shared.set(k, (shared.get(k) ?? 0) + 1);
  }
  const out: Outage[] = [];
  for (const e of body.data) {
    if (!e.location?.startsWith("country/")) continue;
    if (!IODA_RULES.datasources.includes(e.datasource ?? "")) continue;
    if ((e.score ?? 0) < IODA_RULES.minScore) continue;
    if ((shared.get(`${e.datasource}@${e.start}`) ?? 0) >= IODA_RULES.glitchCountries) continue;
    if (typeof e.start !== "number" || typeof e.duration !== "number") throw new FeedError("bad event times");
    if (e.duration > IODA_RULES.maxHours * 3600) continue;
    const start = e.start * 1000;
    const endMs = start + e.duration * 1000;
    // An event that reaches the end of the query window is still going.
    const end = endMs >= w.now - 15 * 60 * 1000 ? null : endMs;
    if (!overlaps(start, end, w)) continue;
    const code = e.location.slice("country/".length).toUpperCase();
    // Two data sources often report one event: join overlapping events in a country into one row.
    const same = out.find((o) => o.countryCode === code && Date.parse(o.startedAt) <= (end ?? Infinity) && start <= (o.endedAt ? Date.parse(o.endedAt) : Infinity));
    if (same) {
      if (start < Date.parse(same.startedAt)) same.startedAt = iso(start);
      if (same.endedAt !== null) same.endedAt = end === null ? null : iso(Math.max(end, Date.parse(same.endedAt)));
      same.source = iodaSource(code, same, w, fetchedAt);
      continue;
    }
    const row: Outage = { id: `ioda-${code}-${e.start}`, location: e.location_name || code, kind: "country", countryCode: code, level: "degraded", startedAt: iso(start), endedAt: end === null ? null : iso(end), source: { name: "IODA", url: "", fetchedAt } };
    row.source = iodaSource(code, row, w, fetchedAt);
    out.push(row);
  }
  return out;
}

function iodaSource(code: string, o: Outage, w: Window, fetchedAt: string) {
  const from = Math.floor(Date.parse(o.startedAt) / 1000);
  const until = Math.floor((o.endedAt ? Date.parse(o.endedAt) : w.now) / 1000);
  return { name: "IODA", url: `${IODA_PAGE}/country/${code}?from=${from}&until=${until}`, fetchedAt };
}
