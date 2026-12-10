import type { Outage, Source } from "../types";
import { FeedError, iso, overlaps, parseJson, time, type Window } from "../feeds/common";

export const RADAR_URL = "https://api.cloudflare.com/client/v4/radar/annotations/outages?dateRange=7d&limit=50";
export const RADAR_PAGE = "https://radar.cloudflare.com/outage-center";

type Raw = {
  id: string | number;
  startDate: string;
  endDate?: string | null;
  linkedUrl?: string | null;
  locations?: string[];
  locationsDetails?: { name: string; code: string }[];
  asns?: (string | number)[];
  asnsDetails?: { asn: string | number; name: string; location?: { name?: string; code?: string } }[];
  outage?: { outageCause?: string; outageType?: string };
};

const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Cloudflare Radar outage annotations. NATIONWIDE is down, anything else degraded. */
export function parseRadar(text: string, w: Window, fetchedAt: string): Outage[] {
  const body = parseJson(text) as { success?: boolean; result?: { annotations?: Raw[] } };
  if (!body?.success || !Array.isArray(body.result?.annotations)) throw new FeedError("Radar response not successful");
  const out: Outage[] = [];
  for (const a of body.result.annotations) {
    const start = time(a.startDate);
    const end = a.endDate ? time(a.endDate) : null;
    if (!overlaps(start, end, w)) continue;
    const places = a.locationsDetails ?? [];
    const asn = a.asnsDetails?.[0];
    const type = a.outage?.outageType;
    // Only the outage type, or a listed network, says this was one network rather than a whole place.
    const isNetwork = type === "NETWORK" || ((a.asns?.length ?? 0) > 0 && type !== "NATIONWIDE" && type !== "REGIONAL");
    const isCountry = !isNetwork && (a.locations?.length ?? 0) > 0;
    const source: Source = { name: "Cloudflare Radar", url: a.linkedUrl || RADAR_PAGE, fetchedAt };
    out.push({
      id: `radar-${a.id}`,
      location: isCountry ? places.map((p) => p.name).join(", ") || a.locations!.join(", ") : asn ? title(asn.name) : "Unknown network",
      kind: isCountry ? "country" : "network",
      country: !isCountry ? asn?.location?.name : undefined,
      countryCode: isCountry && a.locations!.length === 1 ? a.locations![0] : undefined,
      level: a.outage?.outageType === "NATIONWIDE" ? "down" : "degraded",
      scope: a.outage?.outageType,
      cause: a.outage?.outageCause,
      startedAt: iso(start),
      endedAt: end === null ? null : iso(end),
      source,
    });
  }
  return out;
}
