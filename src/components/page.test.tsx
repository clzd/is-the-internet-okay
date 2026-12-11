import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { copy } from "@/content/copy"
import { sampleSnapshot } from "@/data/sample"
import { verdict } from "@/lib/verdict"
import { verdictLines } from "@/lib/verdictLine"
import { Hero } from "./hero"
import { OutageList } from "./outage-list"
import { StatusPanel } from "./status-panel"

describe("page sections, from the sample snapshot", () => {
  it("hero shows the verdict word and the sample notice", () => {
    const v = verdict(sampleSnapshot)
    render(<Hero verdict={v} lines={verdictLines(v, copy.verdict)} checkedAt={sampleSnapshot.checkedAt} sample site={copy.site} copy={copy.hero} words={copy.verdict.words} />)
    expect(screen.getByTestId("verdict-word")).toHaveTextContent(copy.verdict.words[v.level])
    expect(screen.getByText(copy.hero.sampleNote)).toBeInTheDocument()
  })

  it("every service row has its status in words and a link to its source", () => {
    render(<StatusPanel services={sampleSnapshot.services} windowStart={sampleSnapshot.windowStart} checkedAt={sampleSnapshot.checkedAt} copy={copy.panel} />)
    const labels = Object.values(copy.panel.status)
    for (const s of sampleSnapshot.services) {
      const row = document.getElementById(`service-${s.id}`)!
      expect(within(row).getByRole("link", { name: s.name })).toHaveAttribute("href", s.source.url)
      expect(labels.some((l) => within(row).queryAllByText(l).length > 0)).toBe(true)
    }
    expect(sampleSnapshot.services).toHaveLength(21)
  })

  it("every measured outage links to its source", () => {
    render(<OutageList outages={sampleSnapshot.outages} health={sampleSnapshot.outageSources} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getAllByRole("link", { name: "Cloudflare Radar" })).toHaveLength(sampleSnapshot.outages.length)
  })

  it("says so when no outages were measured", () => {
    render(<OutageList outages={[]} health={sampleSnapshot.outageSources} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getByText(copy.outages.empty)).toBeInTheDocument()
  })

  const down = (name: string) => ({ ok: false, source: { name, url: "https://example.com", fetchedAt: sampleSnapshot.checkedAt } })

  it("names an outage source that could not be read, and still lists the other", () => {
    const health = { ...sampleSnapshot.outageSources, radar: down("Cloudflare Radar") }
    const ioda = sampleSnapshot.outages.map((o) => ({ ...o, source: { ...o.source, name: "IODA" } }))
    render(<OutageList outages={ioda} health={health} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getByRole("status")).toHaveTextContent("Cloudflare Radar could not be read at")
    expect(screen.getAllByRole("link", { name: "IODA" })).toHaveLength(ioda.length)
  })

  it("says outage data could not be read, never that there were no outages, when both fail", () => {
    render(<OutageList outages={[]} health={{ radar: down("Cloudflare Radar"), ioda: down("IODA") }} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getByRole("status")).toHaveTextContent(copy.outages.allUnreadable)
    expect(screen.queryByText(copy.outages.empty)).toBeNull()
  })

  it("shows both sources on a row that Radar and IODA both reported", () => {
    const [first, ...rest] = sampleSnapshot.outages
    const both = [{ ...first, alsoSource: { name: "IODA", url: "https://ioda.inetintel.cc.gatech.edu/country/PY", fetchedAt: first.source.fetchedAt } }, ...rest]
    render(<OutageList outages={both} health={sampleSnapshot.outageSources} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getByRole("link", { name: "IODA" })).toHaveAttribute("href", "https://ioda.inetintel.cc.gatech.edu/country/PY")
  })

  it("shows an unreadable service as unknown in words, never as up", () => {
    const services = sampleSnapshot.services.map((s) => (s.id === "github" ? { ...s, readable: false, incidents: [] } : s))
    render(<StatusPanel services={services} windowStart={sampleSnapshot.windowStart} checkedAt={sampleSnapshot.checkedAt} copy={copy.panel} />)
    const row = document.getElementById("service-github")!
    expect(within(row).getByText("Unknown, feed unreachable")).toBeInTheDocument()
    expect(within(row).queryByText(copy.panel.status.up)).toBeNull()
  })

  it("hero says Unknown and that nothing could be read when every source failed", () => {
    const snap = { ...sampleSnapshot, services: sampleSnapshot.services.map((s) => ({ ...s, readable: false })), outages: [], outageSources: { radar: down("Cloudflare Radar"), ioda: down("IODA") } }
    const v = verdict(snap)
    render(<Hero verdict={v} lines={verdictLines(v, copy.verdict)} checkedAt={snap.checkedAt} sample={false} site={copy.site} copy={copy.hero} words={copy.verdict.words} />)
    expect(screen.getByTestId("verdict-word")).toHaveTextContent("Unknown.")
    expect(screen.getByText(copy.verdict.nothingRead)).toBeInTheDocument()
    expect(screen.getByText(copy.hero.facts.placesUnchecked)).toBeInTheDocument()
  })
})

describe("partial outage data", () => {
  const down = (name: string) => ({ ok: false, source: { name, url: "https://example.com", fetchedAt: sampleSnapshot.checkedAt } })
  it("names only the source that was read when it found nothing", () => {
    render(<OutageList outages={[]} health={{ ...sampleSnapshot.outageSources, radar: down("Cloudflare Radar") }} checkedAt={sampleSnapshot.checkedAt} copy={copy.outages} />)
    expect(screen.getByText("IODA measured no outages in the last 7 days.")).toBeInTheDocument()
    expect(screen.queryByText(copy.outages.empty)).toBeNull()
  })
  it("hero does not show a plain no-outages card when a source failed", () => {
    const snap = { ...sampleSnapshot, outages: [], outageSources: { ...sampleSnapshot.outageSources, radar: down("Cloudflare Radar") } }
    const v = verdict(snap)
    render(<Hero verdict={v} lines={verdictLines(v, copy.verdict)} checkedAt={snap.checkedAt} sample={false} site={copy.site} copy={copy.hero} words={copy.verdict.words} />)
    expect(screen.getByText("None measured by IODA")).toBeInTheDocument()
    expect(screen.queryByText(copy.hero.facts.placesNone)).toBeNull()
  })
})

describe("every service feed failing", () => {
  it("hero says Unknown and never claims no major problems", () => {
    const snap = { ...sampleSnapshot, services: sampleSnapshot.services.map((s) => ({ ...s, readable: false })) }
    const v = verdict(snap)
    render(<Hero verdict={v} lines={verdictLines(v, copy.verdict)} checkedAt={snap.checkedAt} sample={false} site={copy.site} copy={copy.hero} words={copy.verdict.words} />)
    expect(screen.getByTestId("verdict-word")).toHaveTextContent("Unknown.")
    expect(screen.getByText("None of the 21 status feeds could be read")).toBeInTheDocument()
    expect(screen.queryByText(/None of the 21 services/)).toBeNull()
  })
})

describe("hero with Claude's text", () => {
  const v = verdict(sampleSnapshot)
  const props = { verdict: v, lines: verdictLines(v, copy.verdict), checkedAt: sampleSnapshot.checkedAt, sample: false, site: copy.site, copy: copy.hero, words: copy.verdict.words }

  it("shows Claude's headline and summary with the note", () => {
    render(<Hero {...props} explanation={{ headline: "Paraguay has a nationwide outage.", summary: "Cloudflare Radar measured it." }} />)
    expect(screen.getByTestId("verdict-line")).toHaveTextContent("Paraguay has a nationwide outage.")
    expect(screen.getByTestId("verdict-summary")).toHaveTextContent("Cloudflare Radar measured it.")
    expect(screen.getByText(copy.hero.writtenBy)).toBeInTheDocument()
  })

  it("shows the rule line and no summary without it", () => {
    render(<Hero {...props} explanation={null} />)
    expect(screen.getByTestId("verdict-line")).toHaveTextContent(props.lines[0])
    expect(screen.queryByTestId("verdict-summary")).toBeNull()
  })
})
