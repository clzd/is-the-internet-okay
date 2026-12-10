import { PARSERS } from "./feeds";
import { iso, type Window } from "./feeds/common";
import { fetchText, type Fetcher } from "./fetchText";
import { mergeOutages } from "./outages/merge";
import { IODA_PAGE, iodaUrl, parseIoda } from "./outages/ioda";
import { RADAR_PAGE, RADAR_URL, parseRadar } from "./outages/radar";
import { SERVICES, type ServiceEntry } from "./services";
import type { Outage, Service, Snapshot, SourceHealth } from "./types";

const WEEK = 7 * 24 * 60 * 60 * 1000;

const sourceName = (page: string) => page.replace(/^https?:\/\//, "").replace(/\/$/, "");

async function readService(entry: ServiceEntry, fetcher: Fetcher, w: Window, fetchedAt: string): Promise<Service> {
  const base = { id: entry.id, name: entry.name, category: entry.category, source: { name: sourceName(entry.page), url: entry.page, fetchedAt } };
  try {
    const incidents = PARSERS[entry.format](await fetchText(fetcher, entry.feed), entry.page, w);
    incidents.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    return { ...base, readable: true, incidents };
  } catch {
    return { ...base, readable: false, incidents: [] };
  }
}

async function readOutages(read: () => Promise<Outage[]>, health: Omit<SourceHealth, "ok">): Promise<{ rows: Outage[]; health: SourceHealth }> {
  try {
    return { rows: await read(), health: { ...health, ok: true } };
  } catch {
    return { rows: [], health: { ...health, ok: false } };
  }
}

/**
 * Reads every source in parallel and never throws. A source that fails is
 * marked unreadable; nothing it would have said appears on the page.
 */
export async function buildSnapshot(fetcher: Fetcher, now: Date, token: string | undefined): Promise<Snapshot> {
  const w: Window = { start: now.getTime() - WEEK, now: now.getTime() };
  const fetchedAt = iso(w.now);

  const [services, radar, ioda] = await Promise.all([
    Promise.all(SERVICES.map((s) => readService(s, fetcher, w, fetchedAt))),
    readOutages(async () => {
      if (!token) throw new Error("no token");
      return parseRadar(await fetchText(fetcher, RADAR_URL, { Authorization: `Bearer ${token}` }), w, fetchedAt);
    }, { source: { name: "Cloudflare Radar", url: RADAR_PAGE, fetchedAt } }),
    readOutages(async () => parseIoda(await fetchText(fetcher, iodaUrl(w)), w, fetchedAt), { source: { name: "IODA", url: IODA_PAGE, fetchedAt } }),
  ]);

  return {
    sample: false,
    checkedAt: fetchedAt,
    windowStart: iso(w.start),
    services,
    outages: mergeOutages(radar.rows, ioda.rows),
    outageSources: { radar: radar.health, ioda: ioda.health },
  };
}
