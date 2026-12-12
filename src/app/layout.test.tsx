import { afterEach, describe, expect, it, vi } from "vitest"
import type { ReactElement, ReactNode } from "react"

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" })
  return { Geist: font, Geist_Mono: font, Gabarito: font }
})
vi.mock("./globals.css", () => ({}))
vi.mock("@next/third-parties/google", () => ({ GoogleAnalytics: () => null }))
vi.mock("@vercel/analytics/next", () => ({ Analytics: () => null }))

type Node = ReactElement<{ children?: ReactNode; gaId?: string }>

function flatten(node: ReactNode): Node[] {
  if (!node || typeof node !== "object") return []
  if (Array.isArray(node)) return node.flatMap(flatten)
  const el = node as Node
  return [el, ...flatten(el.props.children)]
}

async function render() {
  vi.resetModules()
  const { default: RootLayout } = await import("./layout")
  const ga = await import("@next/third-parties/google")
  const va = await import("@vercel/analytics/next")
  const tree = flatten(RootLayout({ children: null, params: Promise.resolve({}) } as never))
  return {
    ga: tree.filter((n) => n.type === ga.GoogleAnalytics),
    vercel: tree.filter((n) => n.type === va.Analytics),
  }
}

describe("root layout analytics", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("always includes Vercel Analytics", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "")
    expect((await render()).vercel).toHaveLength(1)
  })

  it("loads GA4 with the measurement ID when it is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST123")
    const { ga } = await render()
    expect(ga).toHaveLength(1)
    expect(ga[0].props.gaId).toBe("G-TEST123")
  })

  it("leaves GA4 out when no measurement ID is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "")
    expect((await render()).ga).toHaveLength(0)
  })
})
