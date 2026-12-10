import type { PageCopy } from "@/content/copy"
import type { Outage, Snapshot } from "@/data/types"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { LocalTime } from "@/components/local-time"

const words = (s: string) => s.toLowerCase().replace(/_/g, " ")

type Props = { outages: Outage[]; health: Snapshot["outageSources"]; checkedAt: string; copy: PageCopy["outages"] }

export function OutageList({ outages, health, checkedAt, copy }: Props) {
  const rows = [...outages].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 10)
  const failed = Object.values(health).filter((h) => !h.ok)
  const allFailed = failed.length === Object.keys(health).length
  return (
    <section aria-labelledby="outages-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 id="outages-heading" className="font-heading text-3xl font-bold tracking-tight">{copy.heading}</h2>
        <p className="max-w-2xl text-muted-foreground">{copy.note}</p>
      </div>
      {allFailed ? (
        <p role="status">{copy.allUnreadable} <LocalTime iso={checkedAt} />.</p>
      ) : failed.map((h) => (
        <p key={h.source.name} role="status">{copy.sourceUnreadable.replace("{source}", h.source.name)} <LocalTime iso={checkedAt} />.</p>
      ))}
      {allFailed ? null : rows.length === 0 ? (
        <p>{failed.length ? copy.emptyFrom.replace("{names}", Object.values(health).filter((h) => h.ok).map((h) => h.source.name).join(" and ")) : copy.empty}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{copy.columns.where}</TableHead><TableHead>{copy.columns.what}</TableHead>
              <TableHead>{copy.columns.began}</TableHead><TableHead>{copy.columns.ended}</TableHead><TableHead>{copy.columns.source}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-medium whitespace-normal">
                  {o.location}
                  {o.kind === "network" && o.country ? <span className="block font-normal text-muted-foreground">{copy.networkIn.replace("{country}", o.country)}</span> : null}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {o.kind === "network" ? copy.oneNetwork : o.scope === "NATIONWIDE" ? copy.nationwide : copy.disruption}
                  {o.cause ? <span className="block text-muted-foreground">{copy.cause.replace("{cause}", words(o.cause))}</span> : null}
                </TableCell>
                <TableCell><LocalTime iso={o.startedAt} /></TableCell>
                <TableCell>{o.endedAt ? <LocalTime iso={o.endedAt} /> : <Badge variant="destructive">{copy.ongoing}</Badge>}</TableCell>
                <TableCell className="whitespace-normal">
                  <a href={o.source.url} className="underline underline-offset-4">{o.source.name}</a>
                  {o.alsoSource ? <>{", "}<a href={o.alsoSource.url} className="underline underline-offset-4">{o.alsoSource.name}</a></> : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
