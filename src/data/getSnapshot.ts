import { sampleSnapshot } from "./sample";
import type { Snapshot } from "./types";

/** The only way components get data. Swapped for live feeds on day 2. */
export async function getSnapshot(): Promise<Snapshot> {
  return sampleSnapshot;
}
