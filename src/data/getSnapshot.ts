import { cacheLife } from "next/cache";
import { SNAPSHOT_CACHE } from "./cache";
import { buildSnapshot } from "./live";
import { radarToken } from "./outages/token";
import { sampleSnapshot } from "./sample";
import type { Snapshot } from "./types";

/** The only way components get data. Live feeds, cached for 5 minutes. */
export async function getSnapshot(): Promise<Snapshot> {
  "use cache";
  cacheLife(SNAPSHOT_CACHE);
  if (process.env.USE_SAMPLE === "1" && process.env.NODE_ENV !== "production") return sampleSnapshot;
  return buildSnapshot(fetch, new Date(), radarToken());
}
