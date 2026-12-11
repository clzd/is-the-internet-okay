import type { Snapshot } from "@/data/types";
import { statusAt } from "@/lib/status";
import type { VerdictLevel } from "@/lib/verdict";
import { verdict } from "@/lib/verdict";

/** One place with an ongoing measured outage. */
export type PlaceFact = { place: string; country?: string; nationwide: boolean; cause?: string; sources: string[] };
/** One service the company itself reports trouble on. */
export type ServiceFact = { name: string; status: "major outage" | "major trouble"; incidents: string[] };

/**
 * Everything Claude may say, and nothing else. No times or ids, so the same situation
 * gives the same facts on every 5 minute refresh. Used as the cache key.
 */
export type Facts = {
  level: VerdictLevel;
  outages: { places: PlaceFact[]; sourcesRead: string[]; sourcesUnreadable: string[] };
  services: {
    total: number;
    trouble: ServiceFact[];
    minorNotices: string[];
    unreadable: string[];
  };
};

const sorted = (xs: string[]) => [...new Set(xs)].sort();
const words = (code?: string) => (code ? code.toLowerCase().replace(/_/g, " ") : undefined);
const cut = (s: string) => (s.length > 120 ? `${s.slice(0, 117)}...` : s);

export function toFacts(snapshot: Snapshot): Facts {
  const v = verdict(snapshot);
  const byPlace = new Map<string, PlaceFact>();
  for (const o of snapshot.outages.filter((o) => o.endedAt === null)) {
    const prev = byPlace.get(o.location);
    const sources = sorted([...(prev?.sources ?? []), o.source.name, ...(o.alsoSource ? [o.alsoSource.name] : [])]);
    byPlace.set(o.location, {
      place: o.location,
      ...(o.kind === "network" && o.country ? { country: o.country } : {}),
      nationwide: (prev?.nationwide ?? false) || o.level === "down",
      ...((prev?.cause ?? words(o.cause)) ? { cause: prev?.cause ?? words(o.cause) } : {}),
      sources,
    });
  }
  const at = Date.parse(snapshot.checkedAt);
  const trouble = snapshot.services
    .map((s) => ({ s, status: statusAt(s, snapshot.checkedAt) }))
    .filter(({ status }) => status === "down" || status === "degraded")
    .map(({ s, status }): ServiceFact => ({
      name: s.name,
      status: status === "down" ? "major outage" : "major trouble",
      incidents: sorted(
        s.incidents
          .filter((i) => (i.level === "down" || i.level === "degraded") && Date.parse(i.startedAt) <= at && (i.endedAt === null || Date.parse(i.endedAt) > at))
          .map((i) => cut(i.title)),
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    level: v.level,
    outages: {
      places: [...byPlace.values()].sort((a, b) => a.place.localeCompare(b.place)),
      sourcesRead: sorted(v.outageSourcesRead),
      sourcesUnreadable: sorted(v.outageSourcesUnreadable),
    },
    services: {
      total: v.serviceCount,
      trouble,
      minorNotices: sorted(v.servicesMinor),
      unreadable: sorted(v.servicesUnreadable),
    },
  };
}
