import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { copy } from "@/content/copy"
import { SignupForm } from "./signup-form"

const options = [
  { id: "github", name: "GitHub", category: "developer" as const },
  { id: "slack", name: "Slack", category: "work" as const },
]
const ui = () => render(<SignupForm options={options} copy={copy.signup} categories={copy.panel.categories} />)

function fill() {
  fireEvent.change(screen.getByLabelText(copy.signup.email), { target: { value: "name@example.com" } })
  fireEvent.click(screen.getByText("GitHub"))
  fireEvent.click(screen.getByRole("checkbox", { name: copy.signup.consent }))
}
const submit = () => fireEvent.click(screen.getByRole("button", { name: copy.signup.submit }))

afterEach(() => vi.unstubAllGlobals())

describe("SignupForm", () => {
  it("shows field errors and sends nothing when the form is wrong", () => {
    const f = vi.fn()
    vi.stubGlobal("fetch", f)
    ui()
    submit()
    expect(screen.getByText(copy.signup.errors.email)).toBeInTheDocument()
    expect(screen.getByText(copy.signup.errors.services)).toBeInTheDocument()
    expect(screen.getByText(copy.signup.errors.consent)).toBeInTheDocument()
    expect(f).not.toHaveBeenCalled()
  })

  it("shows Sending, then the success line, and clears the form", async () => {
    let answer!: (r: Response) => void
    const f = vi.fn(() => new Promise<Response>((r) => (answer = r)))
    vi.stubGlobal("fetch", f)
    ui()
    fill()
    submit()
    const button = screen.getByRole("button", { name: copy.signup.sending })
    expect(button).toBeDisabled()
    expect(f).toHaveBeenCalledWith("/api/signup", expect.objectContaining({ method: "POST" }))
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ email: "name@example.com", services: ["github"], consent: true, company: "" })
    await act(async () => answer(Response.json({ ok: true })))
    expect(await screen.findByText(copy.signup.success)).toBeInTheDocument()
    expect(screen.getByLabelText(copy.signup.email)).toHaveValue("")
    expect(screen.getByRole("checkbox", { name: copy.signup.consent })).not.toBeChecked()
  })

  it("sends once when submit is pressed twice while sending", async () => {
    const f = vi.fn(() => new Promise<Response>(() => {}))
    vi.stubGlobal("fetch", f)
    ui()
    fill()
    const form = screen.getByRole("button", { name: copy.signup.submit }).closest("form")!
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it("sends the hidden honeypot field as company", async () => {
    const f = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal("fetch", f)
    const { container } = ui()
    fill()
    fireEvent.change(container.querySelector('input[name="company"]')!, { target: { value: "Bot Inc" } })
    submit()
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).company).toBe("Bot Inc")
    expect(await screen.findByText(copy.signup.success)).toBeInTheDocument()
  })

  it("clears the success line once the person edits the form again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true })))
    ui()
    fill()
    submit()
    expect(await screen.findByText(copy.signup.success)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(copy.signup.email), { target: { value: "x" } })
    expect(screen.queryByText(copy.signup.success)).not.toBeInTheDocument()
  })

  it("on a failure shows the error and keeps what was typed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "failed" }, { status: 502 })))
    ui()
    fill()
    submit()
    expect(await screen.findByText(copy.signup.failed)).toBeInTheDocument()
    expect(screen.getByLabelText(copy.signup.email)).toHaveValue("name@example.com")
    expect(screen.getByRole("checkbox", { name: copy.signup.consent })).toBeChecked()
    expect(screen.getByText(copy.signup.picked.replace("{count}", "1").replace("{total}", "2"))).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("button", { name: copy.signup.submit })).toBeEnabled())
  })

  it("on a network error shows the error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline") }))
    ui()
    fill()
    submit()
    expect(await screen.findByText(copy.signup.failed)).toBeInTheDocument()
  })

  it("shows field errors the server sends back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "invalid", errors: { services: "services" } }, { status: 400 })))
    ui()
    fill()
    submit()
    expect(await screen.findByText(copy.signup.errors.services)).toBeInTheDocument()
    expect(screen.queryByText(copy.signup.failed)).not.toBeInTheDocument()
  })
})
