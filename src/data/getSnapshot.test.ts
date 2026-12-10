import { describe, expect, it, vi } from "vitest"

const cacheLife = vi.fn()
vi.mock("next/cache", () => ({ cacheLife }))
vi.mock("./live", () => ({ buildSnapshot: vi.fn(async () => ({ sample: false })) }))

describe("getSnapshot", () => {
  it("caches for 5 minutes", async () => {
    const { getSnapshot } = await import("./getSnapshot")
    await getSnapshot()
    expect(cacheLife).toHaveBeenCalledWith(expect.objectContaining({ revalidate: 300, stale: 300 }))
  })
  it("returns live data, not the sample", async () => {
    const { getSnapshot } = await import("./getSnapshot")
    expect((await getSnapshot()).sample).toBe(false)
  })
})
