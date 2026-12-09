import type { Snapshot } from "@/data/types";
import { statusAt } from "./status";

export type VerdictLevel = "ok" | "mostly" | "not-ok";

/** The facts behind the one-line verdict. Names only, so each can be traced on the page. */
export type Verdict = {
  level: VerdictLevel;
  placesDown: string[];
  placesDisrupted: string[];
  servicesDown: string[];
  servicesDegraded: string[];
  servicesMinor: string[];
  servicesUnreadable: string[];
  serviceCount: number;
};

/**
 * Fixed rule, no AI. Anything down means "not-ok". Anything with major
 * trouble means "mostly". Minor notices and unreadable feeds never change it.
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
    serviceCount: snapshot.services.length,
  };
  const level: VerdictLevel =
    v.placesDown.length || v.servicesDown.length
      ? "not-ok"
      : v.placesDisrupted.length || v.servicesDegraded.length
        ? "mostly"
        : "ok";
  return { level, ...v };
}
