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
    render(<OutageList outages={sampleSnapshot.outages} copy={copy.outages} />)
    expect(screen.getAllByRole("link", { name: "Cloudflare Radar" })).toHaveLength(sampleSnapshot.outages.length)
  })

  it("says so when no outages were measured", () => {
    render(<OutageList outages={[]} copy={copy.outages} />)
    expect(screen.getByText(copy.outages.empty)).toBeInTheDocument()
  })
})
