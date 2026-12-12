import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"

// Runs when a build exists (CI builds first). Locally: npm run build, then npm test.
describe.runIf(existsSync(".next/static"))("browser bundle", () => {
  it("does not contain the Cloudflare token, the HubSpot ids, or their names", () => {
    expect(() => execFileSync("node", ["scripts/check-bundle.mjs", ".next/static"], { stdio: "pipe" })).not.toThrow()
  })
})

describe("token access", () => {
  it("is read in one server-only file", async () => {
    const { readFileSync, readdirSync } = await import("node:fs")
    expect(readFileSync("src/data/outages/token.ts", "utf8")).toMatch(/^import "server-only";/)
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts"))
    const readers = files.filter((f) => readFileSync(`src/${f}`, "utf8").includes("CLOUDFLARE_API_TOKEN"))
    expect(readers).toEqual(["data/outages/token.ts"])
  })

  it("reads the HubSpot ids in one server-only file", async () => {
    const { readFileSync, readdirSync } = await import("node:fs")
    expect(readFileSync("src/lib/hubspot.ts", "utf8")).toMatch(/^import "server-only";/)
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts"))
    const readers = files.filter((f) => readFileSync(`src/${f}`, "utf8").includes("HUBSPOT_"))
    expect(readers).toEqual(["lib/hubspot.ts"])
  })

  it("reads the Anthropic key in one server-only file", async () => {
    const { readFileSync, readdirSync } = await import("node:fs")
    expect(readFileSync("src/lib/explain/client.ts", "utf8")).toMatch(/^import "server-only";/)
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts"))
    const readers = files.filter((f) => readFileSync(`src/${f}`, "utf8").includes("ANTHROPIC_API_KEY"))
    expect(readers).toEqual(["lib/explain/client.ts"])
  })
})
