"use client"

import { useRef, useState } from "react"
import type { PageCopy } from "@/content/copy"
import type { Category, SignupErrors } from "@/data/types"
import { validateSignup } from "@/lib/validateSignup"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Option = { id: string; name: string; category: Category }
type Props = { options: Option[]; copy: PageCopy["signup"]; categories: PageCopy["panel"]["categories"] }

type State = "idle" | "sending" | "sent" | "failed"

/** Checks the signup in the browser, then posts it to /api/signup, which sends it to HubSpot. */
export function SignupForm({ options, copy, categories }: Props) {
  const [email, setEmail] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [consent, setConsent] = useState(false)
  const [company, setCompany] = useState("")
  const [errors, setErrors] = useState<SignupErrors>({})
  const [state, setState] = useState<State>("idle")
  const busy = useRef(false)
  // Editing after a result clears it, so an old "sent" or "failed" line never sits beside new input.
  const touched = () => setState((s) => (s === "sending" ? s : "idle"))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy.current) return
    const result = validateSignup({ email, services: picked, consent }, options.map((o) => o.id))
    setErrors(result.ok ? {} : result.errors)
    if (!result.ok) return setState("idle")
    busy.current = true
    setState("sending")
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), services: picked, consent, company }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: SignupErrors }
      if (res.ok && data.ok) {
        setEmail("")
        setPicked([])
        setConsent(false)
        return setState("sent")
      }
      if (res.status === 400 && data.errors) {
        setErrors(data.errors)
        return setState("idle")
      }
      setState("failed")
    } catch {
      setState("failed")
    } finally {
      busy.current = false
    }
  }
  const toggle = (id: string, on: boolean) => {
    touched()
    setPicked((now) => (on ? [...now, id] : now.filter((x) => x !== id)))
  }
  const groups = (Object.keys(categories) as Category[]).map((c) => ({ c, items: options.filter((o) => o.category === c) })).filter((g) => g.items.length)

  return (
    <section aria-labelledby="signup-heading" className="bg-[#dce8f8] text-[#0d2240]">
      <form onSubmit={submit} noValidate className="relative mx-auto grid w-full max-w-5xl gap-x-12 gap-y-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-20">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h2 id="signup-heading" className="font-heading text-4xl leading-[1.02] font-bold tracking-tight text-balance sm:text-5xl">{copy.heading}</h2>
            <p className="max-w-md text-lg leading-snug">{copy.note}</p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email" className="text-base">{copy.email}</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => { touched(); setEmail(e.target.value) }} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} className="h-12 border-[#0d2240]/30 bg-white text-base text-foreground md:text-base" />
            {errors.email ? <p id="email-error" role="alert" className="text-sm font-medium text-[#a11212]">{copy.errors.email}</p> : null}
          </div>

          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>Company <input type="text" name="company" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} /></label>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex items-start gap-2.5 text-sm leading-snug">
              <Checkbox className="mt-0.5 border-[#0d2240]/50 bg-white" checked={consent} onCheckedChange={(on) => { touched(); setConsent(on === true) }} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? "consent-error" : undefined} />
              {copy.consent}
            </label>
            {errors.consent ? <p id="consent-error" role="alert" className="text-sm font-medium text-[#a11212]">{copy.errors.consent}</p> : null}
          </div>

          <div className="flex flex-col gap-3">
            <Button type="submit" size="lg" disabled={state === "sending"} className="h-12 self-start bg-[#0d2240] px-6 text-base text-white hover:bg-[#0d2240]/85">{state === "sending" ? copy.sending : copy.submit}</Button>
            <p role="status" className="max-w-md font-medium empty:hidden">{state === "sending" ? <span className="sr-only">{copy.sending}</span> : state === "sent" ? copy.success : null}</p>
            <p role="alert" className="max-w-md text-sm font-medium text-[#a11212] empty:hidden">{state === "failed" ? copy.failed : null}</p>
          </div>
        </div>

        <fieldset className="flex min-w-0 flex-col gap-5 rounded-xl bg-white p-5 text-foreground shadow-sm sm:p-7" aria-describedby={errors.services ? "services-error" : undefined}>
          <legend className="sr-only">{copy.services}</legend>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p aria-hidden className="font-heading text-xl font-bold tracking-tight">{copy.services}</p>
            <p className="flex items-baseline gap-3 text-sm text-muted-foreground">
              <span aria-live="polite">{copy.picked.replace("{count}", String(picked.length)).replace("{total}", String(options.length))}</span>
              <button type="button" className="font-medium text-foreground underline underline-offset-4" onClick={() => { touched(); setPicked(picked.length === options.length ? [] : options.map((o) => o.id)) }}>
                {picked.length === options.length ? copy.clear : copy.all}
              </button>
            </p>
          </div>

          {groups.map(({ c, items }) => (
            <div key={c} className="grid gap-x-4 gap-y-2 sm:grid-cols-[7rem_1fr] sm:items-baseline">
              <p className="text-sm font-medium text-muted-foreground">{categories[c]}</p>
              <div className="flex flex-wrap gap-2">
                {items.map((o) => (
                  <label key={o.id} className="cursor-pointer">
                    <input type="checkbox" className="peer sr-only" checked={picked.includes(o.id)} onChange={(e) => toggle(o.id, e.target.checked)} />
                    <span className="flex items-center gap-2 rounded-md border border-[#0d2240]/25 px-3 py-2 text-sm font-medium transition-colors peer-checked:border-[#0d2240] peer-checked:bg-[#0d2240] peer-checked:text-white peer-focus-visible:ring-3 peer-focus-visible:ring-[#0d2240]/40 hover:border-[#0d2240] peer-checked:[&>svg]:opacity-100">
                      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 opacity-25" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
                      {o.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          {errors.services ? <p id="services-error" role="alert" className="text-sm font-medium text-[#a11212]">{copy.errors.services}</p> : null}
        </fieldset>
      </form>
    </section>
  )
}
