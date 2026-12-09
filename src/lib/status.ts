import type { Incident, Level, Service, Status } from "@/data/types";

const RANK: Record<Level, number> = { up: 0, minor: 1, degraded: 2, down: 3 };

const active = (i: { startedAt: string; endedAt: string | null }, from: number, to: number) =>
  Date.parse(i.startedAt) < to && (i.endedAt === null || Date.parse(i.endedAt) > from);

/** Worst level among incidents that overlap [from, to). */
export function worstLevel(incidents: Incident[], from: number, to: number): Level {
  return incidents.reduce<Level>(
    (worst, i) => (active(i, from, to) && RANK[i.level] > RANK[worst] ? i.level : worst),
    "up",
  );
}

/** What the service reports at one moment. Unknown when its feed could not be read. */
export function statusAt(service: Service, at: string): Status {
  if (!service.readable) return "unknown";
  const t = Date.parse(at);
  return worstLevel(service.incidents, t, t + 1);
}

/** Splits the window into equal blocks and gives the worst level in each. */
export function timeline(service: Service, windowStart: string, checkedAt: string, blocks: number) {
  const start = Date.parse(windowStart);
  const step = (Date.parse(checkedAt) - start) / blocks;
  return Array.from({ length: blocks }, (_, k) => {
    const from = start + k * step;
    const to = from + step;
    const status: Status = service.readable ? worstLevel(service.incidents, from, to) : "unknown";
    return { from: new Date(from).toISOString(), to: new Date(to).toISOString(), status };
  });
}

export const isOngoing = (i: { endedAt: string | null }) => i.endedAt === null;
