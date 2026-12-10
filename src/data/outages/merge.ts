import type { Outage } from "../types";

const span = (o: Outage) => [Date.parse(o.startedAt), o.endedAt ? Date.parse(o.endedAt) : Infinity] as const;
const overlap = (a: Outage, b: Outage) => {
  const [as, ae] = span(a);
  const [bs, be] = span(b);
  return as <= be && bs <= ae;
};

/**
 * Radar and IODA rows stay separate claims. When both report the same country at
 * overlapping times, one row shows both sources and keeps Radar's level.
 */
export function mergeOutages(radar: Outage[], ioda: Outage[]): Outage[] {
  const rows = radar.map((r) => ({ ...r }));
  const rest: Outage[] = [];
  for (const i of ioda) {
    // Join only when both agree on whether it is still going, so neither source's claim is hidden.
    const match = rows.find((r) => r.kind === "country" && r.countryCode && r.countryCode === i.countryCode && !r.alsoSource && overlap(r, i) && (r.endedAt === null) === (i.endedAt === null));
    if (match) match.alsoSource = i.source;
    else rest.push(i);
  }
  return [...rows, ...rest].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
