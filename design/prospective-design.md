# Design direction: one bundle of strands

Status: revision 1, awaiting Anthony's review. Not approved.

## The idea

The internet is drawn as a bundle of strands on one shared 7 day timeline, with "now" at the right edge. Each place and each service is a strand. A strand that is whole means no trouble. Thinned means a minor notice, frayed means major trouble, and a cut means it was out. The verdict at the top is a sentence read off the right edge, and every name in it links to the strand that backs it.

Move the "Read the page as of" slider, or click anywhere on a strand, and the whole page (verdict included) re-reads itself for that moment.

## Facts it rests on

1. The spec says every claim must trace to a source. So the verdict is built only from strands, and each strand opens to the source's own notices and link.
2. There are two kinds of evidence: measured (Cloudflare Radar) and self-reported (company status pages). Solid strands are measured. Hollow strands are self-reported.
3. The verdict rule is a pure function of one moment, so it can be computed for any time in the window. That is what makes the slider honest.
4. Real data on 2026-12-09 showed Twilio with 42 minor notices in 7 days and Cloudflare with 24. A two-state "up or degraded" rule would show both as permanently broken. So there are three severities, and only major ones change the verdict.
5. The same snapshot showed a measured nationwide outage in Paraguay and, hours later, Twilio reporting SMS delays to a Paraguayan carrier. One shared time axis makes that kind of coincidence visible. A list of rows hides it.

## Why a competitor's name would not fit

The page is the verdict rule made visible: the sentence, the strands and the slider are one object. Swap in another status product and the measured versus self-reported split, the three severities and the re-readable verdict no longer describe it.

## Strongest case against it, and the answer

"This is the uptime bar every status page has." Uptime bars are per-service daily blocks with no shared reading. Here all strands share one axis, measured and self-reported evidence are drawn differently, and the verdict recomputes at the cursor. If review shows people read it as a plain uptime grid, the idea has failed and needs rework.

Known weak spot: on wide screens the right half of the hero is empty. Open to a better use of that space.

## Rules

- Colour: strand colours come from the fibre colour code used to identify strands in a cable (blue, orange, green, brown, slate, violet, rose, aqua), darkened to read as thin lines on a pale grey. Colour names the group only. Status is carried by shape and by a word at the end of each row, never by colour alone. Red is used only for cut ends.
- Type: Sofia Sans in three widths. The denser the information, the narrower the width: normal for the verdict and prose, condensed for strand labels, extra condensed for the time axis.
- Shape: square corners at 2px. No cards, no pills, no icons.
- Motion: none beyond a short highlight fade.
- Phone: the label and status word sit above each strand, which runs full width.
- Regions question: only places with a measured outage in the window get a strand. There is no world-region row.

## What this changes in SPEC.md if approved

1. `Service` gains `incidents: { level, title, startedAt, endedAt, url }[]`.
2. A third severity, `minor`, sits between up and degraded. It never changes the verdict word.
3. The status panel lists places with outages, not six world regions.
4. The verdict wording follows the sentence builder in the sample.

## Limits of this sample

- Data is a real capture from 2026-12-09, not live. IODA is not in it.
- The AWS feed is not parsed yet, so AWS shows as "can't read feed" on purpose.
- Checked at 1440, 390 and 320 wide, keyboard through the form, and the slider. Not yet checked: screen reader, tablet, reduced motion, dark mode.
- Fonts load from Google Fonts in the sample. The build will self-host them.

## Ledger

| Revision | Feedback and decision | Changes | Evidence | State |
| --- | --- | --- | --- | --- |
| 1 | none yet | first sample | `design/specimen.html`, `design/shots/` | awaiting review |
