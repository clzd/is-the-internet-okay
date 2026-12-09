import type { PageCopy } from "@/content/copy"
import type { Verdict } from "@/lib/verdict"
import { Badge } from "@/components/ui/badge"
import { LocalTime } from "@/components/local-time"

type Props = { verdict: Verdict; lines: string[]; checkedAt: string; sample: boolean; site: PageCopy["site"]; copy: PageCopy["hero"]; words: PageCopy["verdict"]["words"] }

export function Hero({ verdict, lines, checkedAt, sample, site, copy, words }: Props) {
  return (
    <header className="flex flex-col gap-5 pt-12 sm:pt-20">
      <h1 className="text-base font-medium text-muted-foreground">{site.title}</h1>
      <p className="text-5xl font-semibold tracking-tight sm:text-7xl" data-testid="verdict-word">{words[verdict.level]}</p>
      <p className="max-w-2xl text-lg leading-relaxed text-pretty sm:text-xl">{lines.join(" ")}</p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
        <span>{copy.lastChecked} <LocalTime iso={checkedAt} /></span>
        {sample ? <Badge variant="secondary">{copy.sampleNote}</Badge> : null}
      </p>
    </header>
  )
}
