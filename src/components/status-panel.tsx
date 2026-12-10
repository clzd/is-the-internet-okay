"use client"

import type { PageCopy } from "@/content/copy"
import type { Category, Service, Status } from "@/data/types"
import { statusAt, timeline } from "@/lib/status"
import { Badge } from "@/components/ui/badge"
import { Tracker } from "@/components/tracker"
import { formatTime, useInBrowser } from "@/components/local-time"

const ORDER: Category[] = ["foundations", "network", "cloud", "developer", "work", "payments", "ai", "community"]
const BLOCKS = 42 // 7 days in 4 hour blocks

const COLOR: Record<Status, string> = {
  up: "bg-emerald-500",
  minor: "bg-amber-300",
  degraded: "bg-orange-500",
  down: "bg-red-600",
  unknown: "bg-zinc-300 dark:bg-zinc-600",
}
const BADGE: Record<Status, "outline" | "secondary" | "destructive"> = {
  up: "outline", minor: "secondary", degraded: "destructive", down: "destructive", unknown: "outline",
}

type Props = { services: Service[]; windowStart: string; checkedAt: string; copy: PageCopy["panel"] }

export function StatusPanel({ services, windowStart, checkedAt, copy }: Props) {
  const local = useInBrowser()
  return (
    <section aria-labelledby="services-heading" className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h2 id="services-heading" className="font-heading text-3xl font-bold tracking-tight">{copy.heading}</h2>
        <p className="max-w-2xl text-muted-foreground">{copy.note}</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm text-muted-foreground">
          {(Object.keys(COLOR) as Status[]).map((s) => (
            <li key={s} className="flex items-center gap-2"><span aria-hidden className={`size-3 rounded-[2px] ${COLOR[s]}`} />{copy.status[s]}</li>
          ))}
        </ul>
      </div>

      {ORDER.map((category) => {
        const group = services.filter((s) => s.category === category)
        if (!group.length) return null
        return (
          <div key={category} className="flex flex-col">
            <h3 className="flex items-baseline justify-between gap-4 border-b-2 border-foreground pb-2 font-heading text-xl font-bold tracking-tight">{copy.categories[category]}<span className="font-sans text-sm font-normal tracking-normal text-muted-foreground">{group.length} {group.length === 1 ? "service" : "services"}</span></h3>
            <ul>
              {group.map((service) => {
                const status = statusAt(service, checkedAt)
                const blocks = timeline(service, windowStart, checkedAt, BLOCKS)
                const recent = [...service.incidents].sort((a, b) => b.startedAt.localeCompare(a.startedAt))
                return (
                  <li key={service.id} id={`service-${service.id}`} className="border-b py-3">
                    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[11rem_1fr_8.5rem]">
                      <a href={service.source.url} className="font-medium underline-offset-4 hover:underline" title={`${copy.sourceLabel}: ${service.source.name}`}>{service.name}</a>
                      <Tracker
                        className="col-span-2 row-start-2 h-7 sm:col-span-1 sm:row-start-auto"
                        role="img"
                        aria-label={`${service.name}, last 7 days. ${copy.status[status]} now.`}
                        hoverEffect
                        data={blocks.map((b) => ({ key: b.from, color: COLOR[b.status], tooltip: `${formatTime(b.from, local, true)} to ${formatTime(b.to, local, true)}: ${copy.status[b.status]}` }))}
                      />
                      <Badge variant={BADGE[status]} className="justify-self-end">{copy.status[status]}</Badge>
                    </div>
                    {recent.length ? (
                      <details className="pt-2 text-sm sm:pl-[12rem]">
                        <summary className="cursor-pointer text-muted-foreground">{recent.length} {recent.length === 1 ? "notice" : "notices"} this week</summary>
                        <ul className="flex flex-col gap-1.5 pt-2">
                          {recent.slice(0, 6).map((i) => (
                            <li key={i.url + i.startedAt}>
                              <span className="font-medium">{copy.status[i.level]}:</span>{" "}
                              <a href={i.url} className="underline underline-offset-4">{i.title}</a>{" "}
                              <span className="text-muted-foreground">{formatTime(i.startedAt, local, true)} to {i.endedAt ? formatTime(i.endedAt, local, true) : copy.now.toLowerCase()}{i.endEstimated ? ` (${copy.endNotReported})` : null}</span>
                            </li>
                          ))}
                          {recent.length > 6 ? <li className="text-muted-foreground">{recent.length - 6} more on the <a href={service.source.url} className="underline underline-offset-4">{copy.sourceLabel.toLowerCase()}</a>.</li> : null}
                        </ul>
                      </details>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
