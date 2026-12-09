import type { PageCopy } from "@/content/copy"

export function Footer({ copy }: { copy: PageCopy["footer"] }) {
  return (
    <footer className="flex flex-col gap-3 border-t py-8 text-sm text-muted-foreground">
      <p className="max-w-2xl">{copy.sources}</p>
      <p><a href={copy.repoUrl} className="underline underline-offset-4">{copy.repoLabel}</a></p>
    </footer>
  )
}
