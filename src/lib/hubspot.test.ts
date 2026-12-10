import { afterEach, describe, expect, it, vi } from "vitest"
import { TIMEOUT_MS, hubspotConfig, submitToHubspot } from "./hubspot"

afterEach(() => vi.unstubAllEnvs())

describe("hubspotConfig", () => {
  it("needs all three values and a numeric subscription type", () => {
    vi.stubEnv("HUBSPOT_PORTAL_ID", "1234567")
    vi.stubEnv("HUBSPOT_FORM_GUID", "aaaa")
    vi.stubEnv("HUBSPOT_SUBSCRIPTION_TYPE_ID", "abc")
    expect(hubspotConfig()).toBeUndefined()
    vi.stubEnv("HUBSPOT_SUBSCRIPTION_TYPE_ID", " 42 ")
    expect(hubspotConfig()).toEqual({ portalId: "1234567", formGuid: "aaaa", subscriptionTypeId: 42 })
    vi.stubEnv("HUBSPOT_PORTAL_ID", "")
    expect(hubspotConfig()).toBeUndefined()
  })
})

describe("submitToHubspot", () => {
  const cfg = { portalId: "1", formGuid: "g", subscriptionTypeId: 2 }
  const page = { uri: "https://x/", name: "X" }

  it("makes one try with an 8 second timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout")
    const f = vi.fn(async () => new Response(null, { status: 204 }))
    expect(await submitToHubspot({ email: "a@b.co", services: ["github"] }, cfg, "ok", page, f)).toBe(true)
    expect(f).toHaveBeenCalledTimes(1)
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBeInstanceOf(AbortSignal)
    expect(timeout).toHaveBeenCalledWith(8000)
    expect(TIMEOUT_MS).toBe(8000)
    timeout.mockRestore()
  })

  it("does not retry after a failure", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 500 }))
    vi.spyOn(console, "error").mockImplementationOnce(() => {})
    expect(await submitToHubspot({ email: "a@b.co", services: ["github"] }, cfg, "ok", page, f)).toBe(false)
    expect(f).toHaveBeenCalledTimes(1)
  })
})
