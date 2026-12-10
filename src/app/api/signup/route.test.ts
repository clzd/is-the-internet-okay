import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { copy } from "@/content/copy"
import { POST } from "./route"

const ENV = { HUBSPOT_PORTAL_ID: "1234567", HUBSPOT_FORM_GUID: "aaaa-bbbb-cccc", HUBSPOT_SUBSCRIPTION_TYPE_ID: "98765" }
const good = { email: " name@example.com ", services: ["github", "slack"], consent: true, company: "" }
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("https://internet.foundfixed.com/api/signup", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }))

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v)
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ inlineMessage: "Thanks" }), { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("POST /api/signup", () => {
  it("rejects a post without consent and never calls HubSpot", async () => {
    const res = await post({ ...good, consent: false })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ ok: false, errors: { consent: "consent" } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects consent sent as a string", async () => {
    expect((await post({ ...good, consent: "true" })).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects an unknown service id", async () => {
    expect((await post({ ...good, services: ["github", "evil"] })).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects a bad email and a body that is not JSON", async () => {
    expect((await post({ ...good, email: "nope" })).status).toBe(400)
    expect((await post("not json")).status).toBe(400)
    expect((await post(null)).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("accepts a post from our own page", async () => {
    expect((await post(good, { origin: "https://internet.foundfixed.com", "sec-fetch-site": "same-origin" })).status).toBe(200)
  })

  it("refuses a post from another site and sends nothing", async () => {
    expect((await post(good, { origin: "https://evil.example" })).status).toBe(403)
    expect((await post(good, { "sec-fetch-site": "cross-site" })).status).toBe(403)
    expect((await post(good, { origin: "null" })).status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects an email longer than 254 characters", async () => {
    expect((await post({ ...good, email: `${"a".repeat(250)}@example.com` })).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("answers 200 to a filled honeypot and sends nothing", async () => {
    const res = await post({ ...good, company: "Acme Bots" })
    expect(res.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("answers 502 when an env var is missing, and sends nothing", async () => {
    vi.stubEnv("HUBSPOT_FORM_GUID", "")
    const res = await post(good)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ ok: false, error: "not-configured" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends the exact payload HubSpot expects", async () => {
    const res = await post(good)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("https://api.hsforms.com/submissions/v3/integration/submit/1234567/aaaa-bbbb-cccc")
    expect(init.method).toBe("POST")
    expect(init.headers).toEqual({ "Content-Type": "application/json" })
    expect(JSON.parse(init.body as string)).toEqual({
      fields: [
        { objectTypeId: "0-1", name: "email", value: "name@example.com" },
        { objectTypeId: "0-1", name: "watched_services", value: "github;slack" },
      ],
      context: { pageUri: "https://internet.foundfixed.com/", pageName: copy.site.title },
      legalConsentOptions: {
        consent: {
          consentToProcess: true,
          text: copy.signup.consent,
          communications: [{ value: true, subscriptionTypeId: 98765, text: copy.signup.consent }],
        },
      },
    })
    expect(init.body as string).not.toContain("hutk")
  })

  it("removes duplicate service ids", async () => {
    await post({ ...good, services: ["github", "github"] })
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)
    expect(body.fields[1].value).toBe("github")
  })

  it.each([400, 403, 500])("answers 502 when HubSpot answers %i", async (status) => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status }))
    const res = await post(good)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ ok: false, error: "failed" })
  })

  it("answers 502 on a timeout or network error", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"))
    expect((await post(good)).status).toBe(502)
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"))
    expect((await post(good)).status).toBe(502)
  })

  it("logs only the status or error name on a failure, never the email, body or ids", async () => {
    const spies = (["log", "info", "warn", "error"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: "name@example.com is bad" }), { status: 500 }))
    await post(good)
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"))
    await post(good)
    await post({ ...good, consent: false })
    const logged = spies.flatMap((s) => s.mock.calls.map((c) => JSON.stringify(c)))
    expect(logged).toEqual(['["HubSpot signup failed: status 500"]', '["HubSpot signup failed: TimeoutError"]'])
    for (const line of logged) for (const v of [...Object.values(ENV), "name@example.com"]) expect(line).not.toContain(v)
    spies.forEach((s) => s.mockRestore())
  })
})
