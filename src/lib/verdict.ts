import type { Snapshot } from "@/data/types";
import { statusAt } from "./status";

export type VerdictLevel = "ok" | "mostly" | "not-ok" | "unknown";

/** The facts behind the one-line verdict. Names only, so each can be traced on the page. */
export type Verdict = {
  level: VerdictLevel;
  placesDown: string[];
  placesDisrupted: string[];
  servicesDown: string[];
  servicesDegraded: string[];
  servicesMinor: string[];
  servicesUnreadable: string[];
  /** Measured outage sources that could not be read on this check. */
  outageSourcesUnreadable: string[];
  /** Measured outage sources that were read. */
  outageSourcesRead: string[];
  serviceCount: number;
};

/**
 * Fixed rule, no AI. Anything down means "not-ok". Anything with major
 * trouble means "mostly". Minor notices and unreadable feeds never change it.
 * "unknown" when no service feed could be read.
 */
export function verdict(snapshot: Snapshot): Verdict {
  const live = snapshot.outages.filter((o) => o.endedAt === null);
  const names = (level: string) =>
    snapshot.services.filter((s) => statusAt(s, snapshot.checkedAt) === level).map((s) => s.name);

  const v = {
    placesDown: live.filter((o) => o.level === "down").map((o) => o.location),
    placesDisrupted: live.filter((o) => o.level === "degraded").map((o) => o.location),
    servicesDown: names("down"),
    servicesDegraded: names("degraded"),
    servicesMinor: names("minor"),
    servicesUnreadable: names("unknown"),
    outageSourcesUnreadable: Object.values(snapshot.outageSources).filter((s) => !s.ok).map((s) => s.source.name),
    outageSourcesRead: Object.values(snapshot.outageSources).filter((s) => s.ok).map((s) => s.source.name),
    serviceCount: snapshot.services.length,
  };
  // Decided 2026-12-10: with no service feed readable, the page cannot say "Yes.", whatever the outage sources show.
  const noServices = v.serviceCount > 0 && v.servicesUnreadable.length === v.serviceCount;
  const level: VerdictLevel = noServices
    ? "unknown"
    : v.placesDown.length || v.servicesDown.length
      ? "not-ok"
      : v.placesDisrupted.length || v.servicesDegraded.length
        ? "mostly"
        : "ok";
  return { level, ...v };
}
