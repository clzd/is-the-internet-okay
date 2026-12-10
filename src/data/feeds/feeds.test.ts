import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { decode } from "../fetchText"
import { parseAws } from "./aws"
import { FeedError, type Window } from "./common"
import { cleanTitle, parseGoogle } from "./google"
import { parseRss } from "./rss"
import { parseSlack } from "./slack"
import { parseStatuspage } from "./statuspage"

const raw = (name: string) => readFileSync(join(__dirname, "..", "__fixtures__", name))
const text = (name: string) => decode(new Uint8Array(raw(name)))
/** The fixtures were captured at this moment (see __fixtures__/README.md). */
const CAPTURED = Date.parse("2026-12-10T12:43:57Z")
const WEEK = 7 * 24 * 3600 * 1000
const window = (now = CAPTURED): Window => ({ start: now - WEEK, now })

describe("Statuspage parser, real GitHub and Claude feeds", () => {
  it("keeps the incidents in the 7 day window and maps impact to level", () => {
    const github = parseStatuspage(text("statuspage-github.json"), "https://www.githubstatus.com", window())
    expect(github).toHaveLength(2)
    expect(github).toContainEqual({ title: "Disruption with GitHub Actions", level: "down", startedAt: "2026-12-07T19:29:21Z", endedAt: "2026-12-07T20:09:21Z", url: "https://stspg.io/cnznxb68y8n8" })
    expect(github.map((i) => i.level).sort()).toEqual(["down", "minor"])
  })
  it("reads a second Statuspage feed the same way", () => {
    const claude = parseStatuspage(text("statuspage-claude.json"), "https://status.claude.com", window())
    expect(claude.map((i) => [i.level, i.startedAt])).toEqual(expect.arrayContaining([["minor", "2026-12-09T01:17:10Z"], ["down", "2026-12-07T07:30:15Z"]]))
    expect(claude).toHaveLength(2)
  })
  it("skips impact none and maintenance", () => {
    const body = JSON.stringify({ incidents: [
      { name: "Planned", impact: "maintenance", created_at: "2026-12-09T00:00:00Z", resolved_at: null },
      { name: "Note", impact: "none", created_at: "2026-12-09T00:00:00Z", resolved_at: null },
      { name: "Real", impact: "major", created_at: "2026-12-09T00:00:00Z", resolved_at: null },
    ] })
    expect(parseStatuspage(body, "https://x", window()).map((i) => [i.title, i.level, i.endedAt])).toEqual([["Real", "degraded", null]])
  })
  it("rejects a malformed body instead of returning an empty list", () => {
    expect(() => parseStatuspage("<html>rate limited</html>", "https://x", window())).toThrow(FeedError)
    expect(() => parseStatuspage("{}", "https://x", window())).toThrow(FeedError)
  })
})

describe("Google parser, real Cloud and Workspace feeds", () => {
  it("finds nothing open in the week of capture (both feeds were quiet)", () => {
    expect(parseGoogle(text("google-cloud.json"), "https://status.cloud.google.com", window())).toEqual([])
    expect(parseGoogle(text("google-workspace.json"), "https://www.google.com/appsstatus/dashboard", window())).toEqual([])
  })
  it("maps outage and disruption, skips information, and links the incident", () => {
    const now = Date.parse("2026-10-21T00:00:00Z")
    const cloud = parseGoogle(text("google-cloud.json"), "https://status.cloud.google.com", window(now))
    expect(cloud).toEqual([{ title: expect.stringMatching(/^Multiple services/), level: "degraded", startedAt: "2026-10-20T06:00:00Z", endedAt: "2026-10-20T12:08:00Z", url: "https://status.cloud.google.com/incidents/Xs2XTHzAVC9YnafnPyzj" }])
    const ws = parseGoogle(text("google-workspace.json"), "https://www.google.com/appsstatus/dashboard", window(Date.parse("2026-03-22T00:00:00Z")))
    expect(ws.map((i) => i.level)).toEqual(["down"])
    const info = parseGoogle(text("google-workspace.json"), "https://www.google.com/appsstatus/dashboard", window(Date.parse("2026-12-09T00:00:00Z")))
    expect(info).toEqual([]) // the ChromeOS notice that week is SERVICE_INFORMATION
  })
  it("cleans markdown labels out of titles", () => {
    expect(cleanTitle("**Title** ChromeOS customers are experiencing issues\nmore")).toBe("ChromeOS customers are experiencing issues")
    expect(cleanTitle("**Summary:** Mitigating elevated error rate")).toBe("Mitigating elevated error rate")
  })
  it("rejects a malformed body", () => expect(() => parseGoogle('{"error":1}', "https://x", window())).toThrow(FeedError))
})

describe("RSS parser, Azure", () => {
  it("reads the real feed, which was empty at capture", () => expect(parseRss(text("azure.rss"), "https://azure.status.microsoft", window())).toEqual([]))
  it("turns items into degraded incidents with an estimated end", () => {
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel><title>Azure Status</title>
      <item><title>Storage &amp; compute issues in West Europe</title><link>https://azure.status.microsoft/x</link><pubDate>Wed, 09 Dec 2026 10:00:00 Z</pubDate></item>
      <item><title><![CDATA[Networking in East US]]></title><link>https://azure.status.microsoft/y</link><pubDate>Thu, 10 Dec 2026 10:00:00 Z</pubDate></item>
      <item><title>Old</title><pubDate>Mon, 01 Dec 2026 10:00:00 Z</pubDate></item>
    </channel></rss>`
    expect(parseRss(feed, "https://azure.status.microsoft", window())).toEqual([
      { title: "Storage & compute issues in West Europe", level: "degraded", startedAt: "2026-12-09T10:00:00Z", endedAt: "2026-12-10T10:00:00Z", url: "https://azure.status.microsoft/x", endEstimated: true },
      { title: "Networking in East US", level: "degraded", startedAt: "2026-12-10T10:00:00Z", endedAt: null, url: "https://azure.status.microsoft/y", endEstimated: true },
    ])
  })
  it("rejects a body that is not RSS", () => expect(() => parseRss("<html></html>", "https://x", window())).toThrow(FeedError))
})

describe("AWS parser, real UTF-16 feed", () => {
  it("decodes UTF-16 and lists open region events as minor notices that name the region", () => {
    expect(raw("aws.json").subarray(0, 2)).toEqual(Buffer.from([0xfe, 0xff]))
    const aws = parseAws(text("aws.json"), "https://health.aws.amazon.com/health/status", window())
    expect(aws).toHaveLength(2)
    expect(aws.map((i) => i.title)).toEqual(["Multiple services (UAE): Region Availability", "Multiple services (Bahrain): Region Availability"])
    expect(aws.every((i) => i.level === "minor" && i.endedAt === null)).toBe(true)
  })
  it("skips resolved events", () => expect(parseAws('[{"date":"1796800000","status":"0","service_name":"EC2"}]', "https://x", window())).toEqual([]))
  it("rejects a malformed body", () => expect(() => parseAws("not json", "https://x", window())).toThrow(FeedError))
})

describe("Slack parser, real feed", () => {
  it("skips notices (the only active item at capture was a notice)", () => expect(parseSlack(text("slack.json"), "https://slack-status.com", window())).toEqual([]))
  it("maps incident to degraded and outage to down", () => {
    const body = JSON.stringify({ status: "active", active_incidents: [
      { title: "Messages slow", type: "incident", date_created: "2026-12-10T01:00:00-08:00", url: "https://slack-status.com/a" },
      { title: "Slack down", type: "outage", date_created: "2026-12-10T02:00:00-08:00", url: "https://slack-status.com/b" },
    ] })
    expect(parseSlack(body, "https://slack-status.com", window()).map((i) => [i.level, i.startedAt])).toEqual([["degraded", "2026-12-10T09:00:00Z"], ["down", "2026-12-10T10:00:00Z"]])
  })
  it("rejects a malformed body", () => expect(() => parseSlack('{"status":"ok"}', "https://x", window())).toThrow(FeedError))
})

describe("review cases", () => {
  it("skips one bad item instead of blanking the service", () => {
    const body = JSON.stringify({ incidents: [{ name: "Bad", impact: "major", created_at: "not a date" }, { name: "Good", impact: "minor", created_at: "2026-12-09T00:00:00Z", resolved_at: null }] })
    expect(parseStatuspage(body, "https://x", window()).map((i) => i.title)).toEqual(["Good"])
  })
  it("decodes hex entities in RSS titles", () => {
    const feed = `<rss version="2.0"><channel><item><title>Caf&#xE9; &#x26; more</title><pubDate>Thu, 10 Dec 2026 10:00:00 Z</pubDate></item></channel></rss>`
    expect(parseRss(feed, "https://x", window())[0].title).toBe("Café & more")
  })
})
