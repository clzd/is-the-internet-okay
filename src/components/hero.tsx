import type { PageCopy } from "@/content/copy"
import type { Verdict, VerdictLevel } from "@/lib/verdict"
import { LocalTime } from "@/components/local-time"
import type { Explanation } from "@/lib/explain/explain"

type Props = { verdict: Verdict; lines: string[]; checkedAt: string; sample: boolean; site: PageCopy["site"]; copy: PageCopy["hero"]; words: PageCopy["verdict"]["words"]; explanation?: Explanation | null }

/* The band takes the colour of the answer. Text colours are picked to pass contrast on each. */
const BAND: Record<VerdictLevel, string> = {
  ok: "bg-[#cdeedd] text-[#0b3a28]",
  mostly: "bg-[#fbe9a6] text-[#3a2c00]",
  "not-ok": "bg-[#fbd9c8] text-[#4a1a0a]",
  unknown: "bg-zinc-200 text-zinc-900",
}
/* Same colours as the service rows below, so a mark means the same thing everywhere. */
const MARK = { down: "bg-red-600", degraded: "bg-orange-500", minor: "bg-amber-300", unknown: "bg-zinc-300", up: "bg-emerald-500" }

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)

export function Hero({ verdict: v, lines, checkedAt, sample, site, copy, words, explanation }: Props) {
  const line = explanation?.headline ?? lines[0]
  const f = copy.facts
  const places = [...v.placesDown.map((p) => `${p}: ${f.nationwide}`), ...v.placesDisrupted.map((p) => `${p}: ${f.disrupted}`)]
  const major = [...v.servicesDown, ...v.servicesDegraded]
  const noServices = v.serviceCount > 0 && v.servicesUnreadable.length === v.serviceCount
  const facts = [
    v.outageSourcesRead.length
      ? { label: f.places, href: "#outages-heading", mark: v.placesDown.length ? MARK.down : v.placesDisrupted.length ? MARK.degraded : v.outageSourcesUnreadable.length ? MARK.unknown : MARK.up, value: places.length ? places.join(". ") : v.outageSourcesUnreadable.length ? f.placesPartial.replace("{names}", list(v.outageSourcesRead)) : f.placesNone }
      : { label: f.places, href: "#outages-heading", mark: MARK.unknown, value: f.placesUnchecked },
    ...(noServices
      ? [{ label: f.major, href: "#services-heading", mark: MARK.unknown, value: f.servicesUnchecked.replace("{count}", String(v.serviceCount)) }]
      : [
          { label: f.major, href: "#services-heading", mark: v.servicesDown.length ? MARK.down : major.length ? MARK.degraded : MARK.up, value: major.length ? list(major) : f.majorNone.replace("{count}", String(v.serviceCount)) },
          { label: f.minor, href: "#services-heading", mark: v.servicesMinor.length ? MARK.minor : MARK.up, value: v.servicesMinor.length ? list(v.servicesMinor) : f.minorNone },
          ...(v.servicesUnreadable.length ? [{ label: f.unreadable, href: "#services-heading", mark: MARK.unknown, value: list(v.servicesUnreadable) }] : []),
        ]),
  ]

  return (
    <header>
      <div className={BAND[v.level]}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pt-10 pb-24 sm:px-6 sm:pt-14 sm:pb-28">
          <h1 className="font-heading text-[clamp(1.25rem,2.6vw,1.75rem)] leading-tight font-bold tracking-tight text-balance">{site.title}</h1>
          <p className="font-heading text-[clamp(3.5rem,13vw,9rem)] leading-[0.92] font-bold tracking-tight" data-testid="verdict-word">{words[v.level]}</p>
          {line ? <p className="max-w-2xl text-lg leading-snug font-medium text-pretty sm:text-2xl" data-testid="verdict-line">{line}</p> : null}
          {explanation ? (
            <div className="max-w-2xl" data-testid="verdict-summary">
              <p className="text-base leading-snug text-pretty">{explanation.summary}</p>
              <p className="pt-1 text-sm opacity-80">{copy.writtenBy}</p>
            </div>
          ) : null}
          <p className="text-sm opacity-80">{copy.lastChecked} <LocalTime iso={checkedAt} /></p>
        </div>
      </div>

      <div className="mx-auto -mt-16 w-full max-w-5xl px-4 sm:px-6">
        <ul className="grid overflow-hidden rounded-xl border bg-card shadow-sm sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
          {facts.map((fact) => (
            <li key={fact.label} className="border-b last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-r lg:border-b-0 lg:last:border-r-0"><a href={fact.href} className="group flex h-full flex-col gap-1.5 p-5 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <span className="flex items-center gap-2 text-sm text-muted-foreground"><span aria-hidden className={`size-3 rounded-[3px] ${fact.mark}`} />{fact.label}</span>
              <span className="text-lg leading-snug font-semibold text-pretty group-hover:underline group-hover:underline-offset-4">{fact.value}</span>
            </a></li>
          ))}
        </ul>
        {sample ? <p className="pt-3 text-sm text-muted-foreground">{copy.sampleNote}</p> : null}
      </div>
    </header>
  )
}
