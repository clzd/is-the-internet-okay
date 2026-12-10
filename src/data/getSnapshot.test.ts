import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"

const cacheLife = vi.fn()
const live = { sample: false, live: true }
vi.mock("next/cache", () => ({ cacheLife }))
vi.mock("./live", () => ({ buildSnapshot: vi.fn(async () => live) }))

afterEach(() => vi.unstubAllEnvs())

describe("getSnapshot", () => {
  it('is a "use cache" function that caches for 5 minutes', async () => {
    expect(readFileSync("src/data/getSnapshot.ts", "utf8")).toMatch(/async function getSnapshot\(\)[^{]*\{\s*"use cache";/)
    const { getSnapshot } = await import("./getSnapshot")
    await getSnapshot()
    expect(cacheLife).toHaveBeenCalledWith(expect.objectContaining({ revalidate: 300, stale: 300 }))
  })
  it("never serves the sample in production, even with USE_SAMPLE set", async () => {
    vi.stubEnv("USE_SAMPLE", "1")
    vi.stubEnv("NODE_ENV", "production")
    const { getSnapshot } = await import("./getSnapshot")
    expect(await getSnapshot()).toBe(live)
  })
  it("serves the sample in local dev only when asked", async () => {
    vi.stubEnv("USE_SAMPLE", "1")
    vi.stubEnv("NODE_ENV", "development")
    const { getSnapshot } = await import("./getSnapshot")
    expect((await getSnapshot()).sample).toBe(true)
  })
})
