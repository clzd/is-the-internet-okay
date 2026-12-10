import raw from "./sample-snapshot.json";
import type { Outage, Service, Snapshot } from "./types";

type RawPlace = (typeof raw.places)[number];

/** A real capture of the public feeds, taken 2026-12-09. Not live. */
export const sampleSnapshot: Snapshot = {
  sample: true,
  checkedAt: raw.checkedAt,
  windowStart: raw.windowStart,
  services: raw.services.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category as Service["category"],
    readable: s.reachable,
    incidents: s.incidents as Service["incidents"],
    source: s.source,
  })),
  outages: raw.places.map((p: RawPlace): Outage => ({
    id: p.id,
    location: p.name,
    kind: p.kind as Outage["kind"],
    country: p.country ?? undefined,
    level: p.level as Outage["level"],
    scope: p.scope ?? undefined,
    cause: p.cause ?? undefined,
    startedAt: p.startedAt,
    endedAt: p.endedAt,
    source: p.source,
  })),
  outageSources: {
    radar: { ok: true, source: { name: "Cloudflare Radar", url: "https://radar.cloudflare.com/outage-center", fetchedAt: raw.checkedAt } },
    ioda: { ok: true, source: { name: "IODA", url: "https://ioda.inetintel.cc.gatech.edu", fetchedAt: raw.checkedAt } },
  },
};
