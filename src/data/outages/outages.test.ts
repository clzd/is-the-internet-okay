import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { FeedError, type Window } from "../feeds/common"
import { iodaUrl, parseIoda } from "./ioda"
import { mergeOutages } from "./merge"
import { parseRadar } from "./radar"

const text = (name: string) => readFileSync(join(__dirname, "..", "__fixtures__", name), "utf8")
const RADAR_AT = Date.parse("2026-12-10T12:43:57Z")
const IODA_AT = 1796906739 * 1000 // the until= of the country capture
const WEEK = 7 * 24 * 3600 * 1000
const w = (now: number): Window => ({ start: now - WEEK, now })
const at = "2026-12-10T12:43:57Z"

describe("Radar parser, real capture", () => {
  const rows = parseRadar(text("radar-outages.json"), w(RADAR_AT), at)
  it("maps nationwide to down and a network outage to degraded", () => {
    expect(rows.map((r) => [r.location, r.kind, r.level, r.countryCode])).toEqual([
      ["Paraguay", "country", "down", "PY"],
      ["French Polynesia", "country", "down", "PF"],
      ["Colombia Telecomunicaciones S.A. Esp", "network", "degraded", undefined],
    ])
  })
  it("keeps cause, times and a source link on every row", () => {
    expect(rows[0]).toMatchObject({ cause: "WEATHER", startedAt: "2026-12-09T00:45:00Z", endedAt: "2026-12-10T09:30:00Z", source: { name: "Cloudflare Radar", url: "https://x.com/CloudflareRadar/status/2130610476849549684", fetchedAt: at } })
    expect(rows[2].country).toBe("Colombia")
    expect(rows.every((r) => r.source.url.startsWith("https://"))).toBe(true)
  })
  it("rejects an unsuccessful response", () => {
    expect(() => parseRadar('{"success":false,"errors":[{"message":"Authentication error"}]}', w(RADAR_AT), at)).toThrow(FeedError)
  })
})

describe("IODA parser, real country capture", () => {
  const rows = parseIoda(text("ioda-country.json"), w(IODA_AT), at)
  it("asks for country events only", () => expect(iodaUrl(w(IODA_AT))).toContain("entityType=country"))
  it("drops telescope noise, long baseline shifts, low scores and collector glitches", () => {
    const codes = rows.map((r) => r.countryCode)
    // merit-nt events of 400+ hours in NL, SE, RU, SG are not outages
    expect(codes).not.toContain("NL")
    // bgp events that started at the same minute in 60 countries are a glitch
    expect(codes).not.toContain("KP")
    expect(codes).not.toContain("ER")
    expect(rows.length).toBeLessThanOrEqual(10)
  })
  it("keeps real outages that Radar also saw, and joins two data sources into one row", () => {
    expect(rows.filter((r) => r.countryCode === "PY")).toHaveLength(1)
    expect(rows.filter((r) => r.countryCode === "TN")).toHaveLength(1) // ping-slash24 and bgp
    expect(rows.find((r) => r.countryCode === "PF")).toMatchObject({ startedAt: "2026-12-03T21:00:00Z", endedAt: "2026-12-04T00:00:00Z" })
  })
  it("is always degraded and links to the IODA dashboard for that country and time", () => {
    expect(rows.every((r) => r.level === "degraded" && r.kind === "country")).toBe(true)
    expect(rows.find((r) => r.countryCode === "PY")!.source.url).toMatch(/^https:\/\/ioda\.inetintel\.cc\.gatech\.edu\/country\/PY\?from=\d+&until=\d+$/)
  })
  it("rejects a malformed body", () => expect(() => parseIoda('{"error":"x"}', w(IODA_AT), at)).toThrow(FeedError))
})

describe("mergeOutages", () => {
  it("shows one row with both sources when Radar and IODA report the same country and time", () => {
    const merged = mergeOutages(parseRadar(text("radar-outages.json"), w(RADAR_AT), at), parseIoda(text("ioda-country.json"), w(IODA_AT), at))
    const pf = merged.filter((r) => r.countryCode === "PF")
    expect(pf).toHaveLength(1)
    expect(pf[0]).toMatchObject({ level: "down", source: { name: "Cloudflare Radar" }, alsoSource: { name: "IODA" } })
    expect(merged.some((r) => r.countryCode === "TN" && r.source.name === "IODA" && !r.alsoSource)).toBe(true)
  })
  it("lists newest first", () => {
    const merged = mergeOutages(parseRadar(text("radar-outages.json"), w(RADAR_AT), at), [])
    expect(merged.map((r) => r.startedAt)).toEqual([...merged.map((r) => r.startedAt)].sort().reverse())
  })
})

describe("review cases", () => {
  const radar = (a: object) => JSON.stringify({ success: true, result: { annotations: [{ id: 1, startDate: "2026-12-09T00:00:00Z", endDate: null, ...a }] } })
  it("treats a network outage as one network even when Radar also lists its country", () => {
    const [row] = parseRadar(radar({ locations: ["CO"], locationsDetails: [{ name: "Colombia", code: "CO" }], asns: [3816], asnsDetails: [{ asn: 3816, name: "COLOMBIA TELECOMUNICACIONES", location: { name: "Colombia", code: "CO" } }], outage: { outageType: "NETWORK", outageCause: "NETWORK_PROBLEM" } }), w(RADAR_AT), at)
    expect(row).toMatchObject({ kind: "network", location: "Colombia Telecomunicaciones", country: "Colombia", countryCode: undefined, level: "degraded" })
  })
  it("keeps an ongoing IODA row separate from a Radar row that already ended", () => {
    const r = parseRadar(text("radar-outages.json"), w(RADAR_AT), at).filter((x) => x.countryCode === "PY")
    const i = parseIoda(text("ioda-country.json"), w(IODA_AT), at).filter((x) => x.countryCode === "PY")
    expect(r[0].endedAt).not.toBeNull()
    expect(i[0].endedAt).toBeNull()
    expect(mergeOutages(r, i)).toHaveLength(2)
  })
})
