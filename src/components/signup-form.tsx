"use client"

import { useState } from "react"
import type { PageCopy } from "@/content/copy"
import type { Category, SignupErrors } from "@/data/types"
import { validateSignup } from "@/lib/validateSignup"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Option = { id: string; name: string; category: Category }
type Props = { options: Option[]; copy: PageCopy["signup"]; categories: PageCopy["panel"]["categories"] }

/** Placeholder until step 3. It validates and then sends nothing. */
export function SignupForm({ options, copy, categories }: Props) {
  const [email, setEmail] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<SignupErrors>({})
  const [done, setDone] = useState(false)

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const result = validateSignup({ email, services: picked, consent }, options.map((o) => o.id))
    setErrors(result.ok ? {} : result.errors)
    setDone(result.ok)
  }
  const toggle = (id: string, on: boolean) => setPicked((now) => (on ? [...now, id] : now.filter((x) => x !== id)))
  const groups = (Object.keys(categories) as Category[]).map((c) => ({ c, items: options.filter((o) => o.category === c) })).filter((g) => g.items.length)

  return (
    <section aria-labelledby="signup-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 id="signup-heading" className="text-2xl font-semibold tracking-tight">{copy.heading}</h2>
        <p className="max-w-2xl text-muted-foreground">{copy.note}</p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <div className="flex max-w-sm flex-col gap-2">
          <Label htmlFor="email">{copy.email}</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
          {errors.email ? <p id="email-error" role="alert" className="text-sm text-destructive">{copy.errors.email}</p> : null}
        </div>

        <fieldset className="flex flex-col gap-3" aria-describedby={errors.services ? "services-error" : undefined}>
          <legend className="pb-3 text-sm font-medium">{copy.services}</legend>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            {groups.map(({ c, items }) => (
              <div key={c} className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">{categories[c]}</p>
                {items.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={picked.includes(o.id)} onCheckedChange={(on) => toggle(o.id, on === true)} />
                    {o.name}
                  </label>
                ))}
              </div>
            ))}
          </div>
          {errors.services ? <p id="services-error" role="alert" className="text-sm text-destructive">{copy.errors.services}</p> : null}
        </fieldset>

        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox className="mt-0.5" checked={consent} onCheckedChange={(on) => setConsent(on === true)} aria-invalid={!!errors.consent} />
            {copy.consent}
          </label>
          {errors.consent ? <p role="alert" className="text-sm text-destructive">{copy.errors.consent}</p> : null}
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" className="self-start">{copy.submit}</Button>
          {done ? <p role="status" className="text-sm font-medium">{copy.success}</p> : null}
        </div>
      </form>
    </section>
  )
}
