import { copy } from "@/content/copy"
import { getSnapshot } from "@/data/getSnapshot"
import { verdict } from "@/lib/verdict"
import { verdictLines } from "@/lib/verdictLine"
import { explain } from "@/lib/explain/explain"
import { toFacts } from "@/lib/explain/facts"
import { Hero } from "@/components/hero"
import { StatusPanel } from "@/components/status-panel"
import { OutageList } from "@/components/outage-list"
import { SignupForm } from "@/components/signup-form"
import { Footer } from "@/components/footer"

export default async function Page() {
  const snapshot = await getSnapshot()
  const v = verdict(snapshot)
  // The sample capture is never sent to Claude.
  const explanation = snapshot.sample ? null : await explain(toFacts(snapshot), snapshot.services.map((s) => s.name))
  return (
    <>
      <Hero verdict={v} lines={verdictLines(v, copy.verdict)} checkedAt={snapshot.checkedAt} sample={snapshot.sample} site={copy.site} copy={copy.hero} words={copy.verdict.words} explanation={explanation} />
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 pt-14 pb-20 sm:px-6">
        <OutageList outages={snapshot.outages} health={snapshot.outageSources} checkedAt={snapshot.checkedAt} copy={copy.outages} />
        <StatusPanel services={snapshot.services} windowStart={snapshot.windowStart} checkedAt={snapshot.checkedAt} copy={copy.panel} />
      </main>
      <SignupForm options={snapshot.services.map(({ id, name, category }) => ({ id, name, category }))} copy={copy.signup} categories={copy.panel.categories} />
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <Footer copy={copy.footer} />
      </div>
    </>
  )
}
