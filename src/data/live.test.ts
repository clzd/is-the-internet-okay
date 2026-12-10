import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import type { Fetcher } from "./fetchText"
import { buildSnapshot } from "./live"
import { RADAR_URL } from "./outages/radar"
import { SERVICES } from "./services"

const fixture = (name: string) => readFileSync(join(__dirname, "__fixtures__", name))
const NOW = new Date("2026-12-10T12:43:57Z")

/** Serves the saved real responses by URL. `fail` lists URL parts that should fail. */
function fakeFetch(fail: (string | RegExp)[] = [], mode: "500" | "timeout" | "garbage" = "500"): Fetcher {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (fail.some((f) => (typeof f === "string" ? url.includes(f) : f.test(url)))) {
      if (mode === "timeout") throw new DOMException("The operation was aborted due to timeout", "TimeoutError")
      if (mode === "garbage") return new Response("<html>oops</html>", { status: 200 })
      return new Response("err", { status: 500 })
    }
    const body =
      url === RADAR_URL ? (new Headers(init?.headers).get("Authorization") === "Bearer test-token" ? fixture("radar-outages.json") : null)
      : url.includes("ioda") ? fixture("ioda-country.json")
      : url.includes("githubstatus") ? fixture("statuspage-github.json")
      : url.includes("/api/v2/incidents.json") ? fixture("statuspage-claude.json")
      : url.includes("status.cloud.google.com") ? fixture("google-cloud.json")
      : url.includes("appsstatus") ? fixture("google-workspace.json")
      : url.includes("azure") ? fixture("azure.rss")
      : url.includes("aws") ? fixture("aws.json")
      : url.includes("slack") ? fixture("slack.json")
      : null
    return body ? new Response(new Uint8Array(body), { status: 200 }) : new Response("no", { status: 401 })
  })
}

describe("buildSnapshot", () => {
  it("reads every source and marks the snapshot live", async () => {
    const s = await buildSnapshot(fakeFetch(), NOW, "test-token")
    expect(s.sample).toBe(false)
    expect(s.checkedAt).toBe("2026-12-10T12:43:57Z")
    expect(s.windowStart).toBe("2026-12-03T12:43:57Z")
    expect(s.services).toHaveLength(21)
    expect(s.services.every((x) => x.readable)).toBe(true)
    expect(s.outageSources.radar.ok && s.outageSources.ioda.ok).toBe(true)
    expect(s.outages.find((o) => o.countryCode === "PF")?.alsoSource?.name).toBe("IODA")
  })

  it("puts a source on every service, incident and outage", async () => {
    const s = await buildSnapshot(fakeFetch(), NOW, "test-token")
    for (const x of s.services) {
      expect(x.source.url).toMatch(/^https:\/\//)
      expect(x.source.fetchedAt).toBe(s.checkedAt)
      for (const i of x.incidents) expect(i.url).toMatch(/^https:\/\//)
    }
    for (const o of s.outages) expect(o.source.url).toMatch(/^https:\/\//)
  })

  it.each(["500", "timeout", "garbage"] as const)("one feed failing (%s) makes only that service unknown", async (mode) => {
    const s = await buildSnapshot(fakeFetch(["githubstatus"], mode), NOW, "test-token")
    const github = s.services.find((x) => x.id === "github")!
    expect(github).toMatchObject({ readable: false, incidents: [] })
    expect(s.services.filter((x) => !x.readable)).toHaveLength(1)
  })

  it("keeps IODA rows when Radar fails", async () => {
    const s = await buildSnapshot(fakeFetch([RADAR_URL]), NOW, "test-token")
    expect(s.outageSources.radar.ok).toBe(false)
    expect(s.outageSources.ioda.ok).toBe(true)
    expect(s.outages.length).toBeGreaterThan(0)
    expect(s.outages.every((o) => o.source.name === "IODA")).toBe(true)
  })

  it("treats a missing token as Radar failing, and never calls Radar without it", async () => {
    const f = fakeFetch()
    const s = await buildSnapshot(f, NOW, undefined)
    expect(s.outageSources.radar.ok).toBe(false)
    expect(vi.mocked(f).mock.calls.some(([u]) => u === RADAR_URL)).toBe(false)
  })

  it("has no outage rows when Radar and IODA both fail", async () => {
    const s = await buildSnapshot(fakeFetch([RADAR_URL, "ioda"]), NOW, "test-token")
    expect(s.outages).toEqual([])
    expect(s.outageSources.radar.ok || s.outageSources.ioda.ok).toBe(false)
  })

  it("never throws when everything fails", async () => {
    const s = await buildSnapshot(fakeFetch([/./], "timeout"), NOW, "test-token")
    expect(s.services.every((x) => !x.readable)).toBe(true)
    expect(s.outages).toEqual([])
  })

  it("sends a User-Agent and a timeout on every request", async () => {
    const f = fakeFetch()
    await buildSnapshot(f, NOW, "test-token")
    const calls = vi.mocked(f).mock.calls
    expect(calls).toHaveLength(SERVICES.length + 2)
    for (const [, init] of calls) {
      expect(new Headers(init?.headers).get("User-Agent")).toMatch(/is-the-internet-okay/)
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
  })
})
