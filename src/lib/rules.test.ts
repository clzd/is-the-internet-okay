import { describe, expect, it } from "vitest"
import { copy } from "@/content/copy"
import type { Incident, Outage, Service, Snapshot } from "@/data/types"
import { statusAt, timeline } from "./status"
import { validateSignup } from "./validateSignup"
import { verdict } from "./verdict"
import { verdictLines } from "./verdictLine"

const NOW = "2026-12-09T12:00:00Z"
const WEEK_AGO = "2026-12-02T12:00:00Z"
const source = { name: "example.com", url: "https://example.com", fetchedAt: NOW }
const incident = (level: Incident["level"], startedAt: string, endedAt: string | null): Incident => ({ title: "t", level, startedAt, endedAt, url: "https://example.com/i" })
const service = (name: string, incidents: Incident[] = [], readable = true): Service => ({ id: name.toLowerCase(), name, category: "cloud", readable, incidents, source })
const outage = (location: string, level: Outage["level"], endedAt: string | null): Outage => ({ id: location, location, kind: "country", level, startedAt: "2026-12-09T01:00:00Z", endedAt, source })
const snap = (services: Service[], outages: Outage[] = [], radar = true, ioda = true): Snapshot => ({ sample: true, checkedAt: NOW, windowStart: WEEK_AGO, services, outages, outageSources: { radar: { ok: radar, source: { ...source, name: "Cloudflare Radar" } }, ioda: { ok: ioda, source: { ...source, name: "IODA" } } } })

describe("statusAt", () => {
  it("is up with no incidents", () => expect(statusAt(service("A"), NOW)).toBe("up"))
  it("takes the worst open incident", () => {
    const s = service("A", [incident("minor", "2026-12-09T10:00:00Z", null), incident("down", "2026-12-09T11:00:00Z", null)])
    expect(statusAt(s, NOW)).toBe("down")
  })
  it("ignores incidents that already ended", () => expect(statusAt(service("A", [incident("down", "2026-12-08T10:00:00Z", "2026-12-08T11:00:00Z")]), NOW)).toBe("up"))
  it("is unknown when the feed could not be read, never up", () => expect(statusAt(service("A", [], false), NOW)).toBe("unknown"))
})

describe("timeline", () => {
  it("marks only the blocks an incident touched", () => {
    const blocks = timeline(service("A", [incident("degraded", "2026-12-02T12:30:00Z", "2026-12-02T13:00:00Z")]), WEEK_AGO, NOW, 7)
    expect(blocks.map((b) => b.status)).toEqual(["degraded", "up", "up", "up", "up", "up", "up"])
  })
  it("is all unknown for an unreadable feed", () => expect(timeline(service("A", [], false), WEEK_AGO, NOW, 3).every((b) => b.status === "unknown")).toBe(true))
})

describe("verdict", () => {
  it("is ok when everything is up", () => expect(verdict(snap([service("A"), service("B")])).level).toBe("ok"))
  it("is ok with empty lists", () => expect(verdict(snap([])).level).toBe("ok"))
  it("stays ok for minor notices and unreadable feeds, but names them", () => {
    const v = verdict(snap([service("A", [incident("minor", "2026-12-09T10:00:00Z", null)]), service("B", [], false)]))
    expect(v).toMatchObject({ level: "ok", servicesMinor: ["A"], servicesUnreadable: ["B"] })
  })
  it("is mostly when a service reports major trouble", () => expect(verdict(snap([service("A", [incident("degraded", "2026-12-09T10:00:00Z", null)])])).level).toBe("mostly"))
  it("is mostly when one network is disrupted", () => expect(verdict(snap([service("A")], [outage("Net", "degraded", null)])).level).toBe("mostly"))
  it("is not-ok when a service reports a major outage", () => expect(verdict(snap([service("A", [incident("down", "2026-12-09T10:00:00Z", null)])])).level).toBe("not-ok"))
  it("is not-ok for an ongoing nationwide outage", () => expect(verdict(snap([service("A")], [outage("Paraguay", "down", null)])).placesDown).toEqual(["Paraguay"]))
  it("ignores outages that ended", () => expect(verdict(snap([service("A")], [outage("Paraguay", "down", "2026-12-09T02:00:00Z")])).level).toBe("ok"))
})

describe("verdictLines", () => {
  it("always states the count of services checked", () => expect(verdictLines(verdict(snap([service("A"), service("B")])), copy.verdict).join(" ")).toContain("None of the 2 services"))
  it("names every place and service it relies on", () => {
    const v = verdict(snap([service("A", [incident("down", "2026-12-09T10:00:00Z", null)]), service("B", [incident("minor", "2026-12-09T10:00:00Z", null)]), service("C", [incident("minor", "2026-12-09T10:00:00Z", null)])], [outage("Paraguay", "down", null)]))
    const text = verdictLines(v, copy.verdict).join(" ")
    expect(text).toBe("Paraguay has a nationwide outage, measured by Cloudflare Radar. A reports a major outage. B and C have minor notices open.")
  })
})

describe("validateSignup", () => {
  const ids = ["github", "slack"]
  it("accepts a valid signup", () => expect(validateSignup({ email: "name@example.com", services: ["github"], consent: true }, ids)).toEqual({ ok: true }))
  it("rejects a bad email", () => expect(validateSignup({ email: "nope", services: ["github"], consent: true }, ids)).toEqual({ ok: false, errors: { email: "email" } }))
  it("rejects no services", () => expect(validateSignup({ email: "name@example.com", services: [], consent: true }, ids)).toEqual({ ok: false, errors: { services: "services" } }))
  it("rejects a service that is not on the page", () => expect(validateSignup({ email: "name@example.com", services: ["evil"], consent: true }, ids)).toMatchObject({ ok: false }))
  it("rejects missing consent", () => expect(validateSignup({ email: "name@example.com", services: ["github"], consent: false }, ids)).toEqual({ ok: false, errors: { consent: "consent" } }))
  it("reports every problem at once", () => expect(validateSignup({ email: "", services: [], consent: false }, ids)).toEqual({ ok: false, errors: { email: "email", services: "services", consent: "consent" } }))
})

describe("verdict when sources fail", () => {
  it("says the outage data is partial when one outage source failed", () => {
    const v = verdict(snap([service("A")], [], false, true))
    expect(v).toMatchObject({ level: "ok", outageSourcesUnreadable: ["Cloudflare Radar"], outageSourcesRead: ["IODA"] })
    const lines = verdictLines(v, copy.verdict).join(" ")
    expect(lines).toContain("IODA lists no ongoing outage")
    expect(lines).toContain("Outage data is partial: could not read Cloudflare Radar.")
  })
  it("never says no outages when neither outage source could be read; the word comes from services", () => {
    const v = verdict(snap([service("A", [incident("degraded", "2026-12-09T10:00:00Z", null)])], [], false, false))
    expect(v.level).toBe("mostly")
    const lines = verdictLines(v, copy.verdict).join(" ")
    expect(lines).toContain(copy.verdict.placesUnchecked)
    expect(lines).not.toMatch(/no ongoing outage/)
  })
  it("is unknown when no source at all could be read", () => {
    const v = verdict(snap([service("A", [], false), service("B", [], false)], [], false, false))
    expect(v.level).toBe("unknown")
    expect(verdictLines(v, copy.verdict)).toEqual([copy.verdict.nothingRead])
  })
  it("is unknown when every service feed fails, even if outage data was read", () => {
    const v = verdict(snap([service("A", [], false), service("B", [], false)], [], true, true))
    expect(v.level).toBe("unknown")
    const lines = verdictLines(v, copy.verdict).join(" ")
    expect(lines).toContain("Could not read any of the 2 service status feeds.")
    expect(lines).toContain("list no ongoing outage")
  })
  it("still answers when only some service feeds fail", () => expect(verdict(snap([service("A", [], false), service("B")])).level).toBe("ok"))
})
