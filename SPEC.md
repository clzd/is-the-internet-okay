# SPEC: Is the internet okay right now?

A live status page. It shows measured outages and service status only. No news, no speculation. Every item on the page carries a `source` (name, URL, time fetched) and links to it.

Stack: Next.js (App Router), TypeScript (strict), Vercel Hobby. Free tiers only.

## Sections

| # | Section | Shows | Data source (final) | Refresh |
|---|---------|-------|---------------------|---------|
| 1 | Hero | Question as the heading, one-line verdict, "last checked" time | Step 1: rule below. Step 4: Claude API, from the same data | Data every 5 min. Claude's line when the facts change (step 4) |
| 2 | Status panel | Regions and services, each `up`, `degraded` or `down`, with a source link | Regions: Cloudflare Radar outages and IODA. Services: 21 public status feeds | 5 min |
| 3 | Recent outages | Last 10 outages: where, cause, start, end or "ongoing", source link | Cloudflare Radar outages and IODA | 5 min |
| 4 | Alert signup | Email, services to watch (checkboxes), consent checkbox, submit | HubSpot Forms API (step 3, see Alert signup below) | n/a |
| 5 | Footer | Data sources with links, "last checked", repo link | Copy file | n/a |

Step 1 verdict rule (no AI): anything down (a service reporting a major outage, or an ongoing nationwide outage) = "Not entirely." Otherwise any major trouble = "Mostly." Otherwise "Yes." Minor notices and unreadable feeds never change the word, but the sentence names them. The sentence always names the places and services it relies on.

Status rule for places: a country is `down` if a source lists an active nationwide outage there, `degraded` for any other active outage, else `up`. A world region is `degraded` if any country in it is not `up`, and it names those countries. A world region is never `down`. Confirmed 2026-12-09: Radar outages carry `outage.outageType` (such as NATIONWIDE), `outage.outageCause`, `locations`, `asns`, `startDate`, `endDate` and `linkedUrl`.

Second outage source: IODA (Georgia Tech), `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events`, free, no account, confirmed 2026-12-09. Radar and IODA outages are listed with their own source link and never merged into one claim. If both report the same place and time, show one row with both sources.

Measured cloud signal: Radar's `/radar/origins` API covers amazon, google, microsoft and oracle by cloud region (confirmed reachable with the token). The AWS, Google Cloud and Azure rows show it beside the self-reported status. Exact metric and thresholds are set in its own PR after live data (see Live data, Deferred).

## Services

21 services, grouped by category in the panel. Service status is self-reported by each company, and the panel says so. Region status is measured by Cloudflare Radar. Each feed below returned data with no account on 2026-12-09. A service ships only while its feed keeps working; a dead feed shows as "unknown", never as "up".

| Category | Service | Feed | Format |
|----------|---------|------|--------|
| Cloud | AWS | https://health.aws.amazon.com/public/currentevents | AWS JSON (UTF-16) |
| Cloud | Google Cloud | https://status.cloud.google.com/incidents.json | Google JSON |
| Cloud | Microsoft Azure | https://azure.status.microsoft/en-us/status/feed/ | RSS |
| Network | Cloudflare | https://www.cloudflarestatus.com/api/v2/summary.json | Statuspage |
| Network | Akamai | https://status.akamai.com/api/v2/summary.json | Statuspage |
| Developer | GitHub | https://www.githubstatus.com/api/v2/summary.json | Statuspage |
| Developer | Vercel | https://www.vercel-status.com/api/v2/summary.json | Statuspage |
| Work | Slack | https://slack-status.com/api/v2.0.0/current | Slack JSON |
| Work | Zoom | https://status.zoom.us/api/v2/summary.json | Statuspage |
| Work | Google Workspace | https://www.google.com/appsstatus/dashboard/incidents.json | Google JSON |
| Payments | Square | https://www.issquareup.com/api/v2/summary.json | Statuspage |
| AI | OpenAI | https://status.openai.com/api/v2/summary.json | Statuspage |
| AI | Claude (Anthropic) | https://status.claude.com/api/v2/summary.json | Statuspage |
| Payments | Stripe | https://www.stripestatus.com/api/v2/summary.json | Statuspage |
| Community | Discord | https://discordstatus.com/api/v2/summary.json | Statuspage |
| Community | Reddit | https://www.redditstatus.com/api/v2/summary.json | Statuspage |
| Foundations | DigiCert (certificates) | https://status.digicert.com/api/v2/summary.json | Statuspage |
| Foundations | GoDaddy (domains and DNS) | https://status.godaddy.com/api/v2/summary.json | Statuspage |
| Foundations | Twilio and SendGrid (messaging) | https://status.twilio.com/api/v2/summary.json | Statuspage |
| Foundations | npm (code registry) | https://status.npmjs.org/api/v2/summary.json | Statuspage |
| Foundations | Docker Hub (code registry) | https://www.dockerstatus.com/api/v2/summary.json | Statuspage |

Rejected on 2026-12-09: Fastly (status site blocks automated reads, 403), PayPal, Adyen and Braintree (no JSON feed), Gemini (no feed of its own; Google Cloud covers Google's AI platform), Grok (cut by Anthony). Checked and working if a slot opens: Shopify. Note: use www.stripestatus.com for Stripe; the JSON at status.stripe.com returned a 2024 timestamp.

Each service is one entry in `src/data/services.ts`: id, name, category, feed URL, format. Five parsers: Statuspage (16 services), Google JSON (2), RSS (Azure), AWS, Slack.

## Live data (step 1, days 2 to 3)

Goal: `getSnapshot()` returns live data instead of the 2026-12-09 capture. The page, components and verdict rule do not change shape.

### Fetching

- `getSnapshot()` runs on the server only. It fetches every source in parallel and never throws. Each source has an 8 second timeout and sends a plain User-Agent (`is-the-internet-okay`).
- Cache: `getSnapshot()` is a `"use cache"` function with `cacheLife({ stale: 300, revalidate: 300, expire: 3600 })`. Visitors share one fetch every 5 minutes at most, so the feeds see about 300 requests a day each. If no one visits for an hour the next visitor waits for a fresh fetch.
- `checkedAt` is the time the fetch ran. `sample` is `false`. Every item's `source.fetchedAt` is that same time.
- Code layout: `src/data/services.ts` (the 21 entries), `src/data/feeds/` (one parser per format: statuspage, google, rss, aws, slack), `src/data/outages/` (radar, ioda, merge, token), `src/data/live.ts` (`buildSnapshot`, fetches everything and never throws). Each parser is a pure function from the raw response text to incidents or outages, so tests feed it saved fixtures with no network.
- The sample capture stays in the repo as the test fixture for the page, and as a fallback in local dev with `USE_SAMPLE=1`. Production never shows it.

### Services (21 status feeds)

- Statuspage services read `/api/v2/incidents.json` (the last 50 incidents, which covers the 7 day timeline), not `summary.json`. Impact mapping as in Data types. Maintenance and `none` are skipped.
- Google Cloud and Workspace: `SERVICE_OUTAGE` is down, `SERVICE_DISRUPTION` is degraded, `SERVICE_INFORMATION` is skipped.
- Azure RSS: each item in the 7 day window is a degraded incident. The feed has no end time, so an item counts as open for 24 hours from its date, then as ended. The row says "end time not reported".
- AWS: the body is UTF-16 JSON. AWS publishes no history, so the AWS timeline only shows events still listed. Status "0" is resolved. Every other event names one region and counts as `minor`: it shows on the AWS row with the region in its title and never changes the headline word. Decided by Anthony 2026-12-10, because AWS has listed UAE and Bahrain "Region Availability" events as open since March 2026.
- Slack: `incident` is degraded, `outage` is down. Only active incidents are listed.
- Only incidents that overlap the 7 day window are kept.

### Outages (measured)

- Cloudflare Radar: `GET /client/v4/radar/annotations/outages?dateRange=7d&limit=50` with `Authorization: Bearer $CLOUDFLARE_API_TOKEN`. Mapping is the one in Sections (NATIONWIDE is down, anything else degraded, country or network kind). Source link is `linkedUrl`, else the Radar outage center.
- IODA: `GET /v2/outages/events?from=&until=&entityType=country` for the last 7 days. Without `entityType` the response stops at 500 events, mostly single networks. IODA has no nationwide flag, so an IODA outage is always `degraded`. Source link is the IODA dashboard for that country and time range. Rules, set from the 2026-12-10 capture (276 country events, 10 kept):
  - Data sources `bgp`, `ping-slash24` and `gtr` only. The darknet telescope (`merit-nt`) reported 400 hour "outages" in the Netherlands, Sweden and Singapore.
  - Score at least 5000.
  - 72 hours or shorter. Longer events are baseline shifts. Known gap: a real shutdown longer than 3 days drops out of IODA (Radar still lists it).
  - Events on one data source that start at the same minute in 5 or more countries are a collector glitch (60 countries at once in the capture) and are dropped.
  - Overlapping events in one country (for example `ping-slash24` and `bgp`) become one row.
  - An event that reaches the end of the query window is ongoing.
- If Radar and IODA report the same country with overlapping times, the row shows both source links. The level is Radar's.
- Newest first, at most 10 rows (Sections, row 3).

### Secrets

- `CLOUDFLARE_API_TOKEN` is set in Vercel (Production and Preview, done 2026-12-10) and in `.env.local` locally. It is read only inside `src/data/outages/token.ts`, which imports `server-only`. It is never sent to the browser, logged, or committed.
- IODA and the 21 feeds need no key.

### When a source fails

A failure is a timeout, a non-200 status, or a body the parser cannot read.

| What fails | Page shows | Verdict |
|------------|------------|---------|
| One service feed | That row: "Unknown, feed unreachable" in words, grey blocks, link to the company's page. Never "up" | Unchanged word. The sentence names the unreadable services |
| Radar | Outages from IODA only, plus a line: "Cloudflare Radar could not be read at {time}" | The sentence says the outage data is partial |
| IODA | Outages from Radar only, plus the same line for IODA | Same |
| Radar and IODA | No outage rows. "Outage data could not be read at {time}". Never "no outages" | The sentence says places could not be checked. The word comes from services only |
| Token missing | Same as Radar failing | Same as Radar failing |
| All 21 service feeds | Every service row unknown. Outage rows as usual | The word is "Unknown." The sentence says no service feed could be read |
| Everything | Every row unknown, the line above, and the word "Unknown" instead of Yes / Mostly / Not entirely | "We could not read any source at {time}" |

To support this, `Snapshot` gains `outageSources: { radar: SourceHealth; ioda: SourceHealth }` where `SourceHealth` is `{ ok: boolean; source: Source }`. `verdict()` gains the "Unknown." word when no service feed can be read, even if Radar or IODA still work (decided by Anthony 2026-12-10).

### Deferred

Radar's measured cloud signal for AWS, Google Cloud and Azure (`/radar/origins`) moves to its own small PR after this one, so this PR stays about swapping in live feeds.

### Tests for this step

- Fixtures: one raw response per format, captured 2026-12-10 with curl and saved unchanged in `src/data/__fixtures__/` (URLs and times in its README). Tests read those files. No test touches the network.
- Each of the five feed parsers and the Radar and IODA parsers: maps a real fixture to the expected incidents or outages, skips maintenance or out of window items, and rejects a malformed body (returns an error, not an empty list).
- `getSnapshot()` with fetch mocked: one feed times out and only that service is `unknown`; Radar fails and IODA rows still show; both fail and the page says outage data could not be read; every service and outage carries a source.
- Cache: `getSnapshot` declares `cacheLife` with `revalidate: 300` (checked by unit test on the exported config).
- Secrets: after `next build`, no file under `.next/static` contains `CLOUDFLARE_API_TOKEN` or the token value (`scripts/check-bundle.mjs`; a test runs it when a build exists). The token is read only in `src/data/outages/token.ts`, which imports `server-only`.
- CI: `.github/workflows/ci.yml` runs lint, build, typecheck, tests and the bundle check on every pull request and on main.
- The page renders the failure states above from hand-built snapshots.

## Alert signup (step 3)

The form posts to our own server route, which checks it again and sends it to HubSpot. The browser never talks to HubSpot. Signup only collects: no alert emails are sent in this step (Out of scope).

### HubSpot setup (Anthony, free plan)

1. A contact property `watched_services`, type multiple checkboxes, one option per service id in `src/data/services.ts` (internal value = our id).
2. A form "Internet alerts signup" with two fields: Email, and `watched_services`.
3. Consent on that form: "Consent checkbox for communications", with one subscription type "Internet alerts".
4. He gives us three values: portal ID, form GUID, subscription type ID. None is a password, but they stay out of the repo anyway.

### Env vars (Vercel Production and Preview, and `.env.local`)

`HUBSPOT_PORTAL_ID`, `HUBSPOT_FORM_GUID`, `HUBSPOT_SUBSCRIPTION_TYPE_ID`. Read only in `src/lib/hubspot.ts`, which imports `server-only`. If any is missing, the route answers "not configured" and the form shows the error state. Nothing is faked.

### The call

`POST https://api.hsforms.com/submissions/v3/integration/submit/{portalId}/{formGuid}` (HubSpot's v3 submit endpoint, no API key needed). Body:

- `fields`: `email`, and `watched_services` as the picked ids joined with `;`.
- `context`: `pageUri` and `pageName` only. No `hutk` tracking cookie, no IP.
- `legalConsentOptions.consent`: `consentToProcess: true`, `text` = the consent line on the page, `communications: [{ value: true, subscriptionTypeId, text }]`.

Timeout 8 seconds. One try, no retries.

### Route: `src/app/api/signup/route.ts`

- Runs `validateSignup` on the server with the same service ids. A bad body or missing consent gets 400 and HubSpot is never called.
- A filled hidden field (`company`, a honeypot for bots) gets a fake 200 and nothing is sent.
- A post from another site (an `Origin` that is not our host, or `Sec-Fetch-Site: cross-site`) gets 403. A script can fake these headers, so HubSpot's confirmation email stays the real check that the address owner agreed.
- Emails longer than 254 characters are rejected.
- HubSpot 200 or 204 gives 200. Anything else, a timeout, or missing env vars gives 502. A failure logs only the status code or error name, never the email, the response body or the ids.

### States on the page

| State | Shows |
|-------|-------|
| Sending | Button disabled, reads "Sending..." |
| Sent | Success line, form fields cleared |
| Invalid | Field errors as today (checked in the browser first, then on the server) |
| Failed | Error line under the button, everything typed stays, button works again |

Proposed copy (needs Anthony's OK before it ships):
- success: "You're on the list. HubSpot may send one email to confirm your address."
- failed: "That didn't go through. Nothing was saved. Try again in a minute."

### Tests

- Route: no consent gives 400 and no fetch. Unknown service id gives 400. Honeypot gives 200 and no fetch. Missing env gives 502. Another site's origin gives 403. Failure logs carry no email or ids.
- Payload: with fetch mocked, the URL, fields, `;` join, context and `legalConsentOptions` match exactly.
- HubSpot 400, 500 and a timeout each give 502.
- Form: shows Sending, then Sent and clears; on 502 shows the error and keeps the email and picks. Two quick submits send once. Editing after a result clears the old line.
- Secrets: the bundle check also looks for `HUBSPOT_` in `.next/static`.
- Manual: one real signup on the Vercel preview lands in HubSpot as a contact with the services and consent recorded. Done by Anthony with his own email.

## Explain (step 4)

Claude writes the hero line and a short summary from the same live data. The rule from step 1 still decides the word (Yes, Mostly, Not entirely, Unknown) and stays as the fallback line. Claude's text ships only if it passes the checks below; otherwise the page shows the rule line, as today.

### The call

- Model: Claude Haiku 5.5 (`claude-haiku-5-5`), the cheapest current model: $0.10 per million input tokens, $0.50 per million output (Anthropic's model table as of 2026-11-03; confirm on the Console pricing page when creating the key). Official SDK `@anthropic-ai/sdk`.
- `output_config.effort: "low"`, `max_tokens: 1024`, 10 seconds per request and 15 seconds for the whole run, no SDK retries (`maxRetries: 0`).
- Two tools, run by our code from the snapshot already fetched (no extra network calls):
  - `get_outages`: ongoing measured outages (place, nationwide or not, cause as recorded, source name, start) and which outage sources could be read.
  - `get_service_status`: services with a major outage or major trouble (name, status, the company's incident title, cut to 120 characters), names with minor notices, names whose feed could not be read, and the total count.
- At most 3 requests per run (one tool round, then the answer). A run that does not finish by then counts as a failure.
- The answer is structured JSON (`output_config.format`): `level`, `headline` (one sentence, at most 140 characters), `summary` (at most 3 sentences, at most 400 characters).
- System prompt: say only what the tools return; name each place and service you rely on; no causes, predictions, history or advice beyond the tool data; plain English, no dashes.
- Prompt caching: on, with automatic caching (`cache_control: { type: "ephemeral" }` on the request). The second request in each run re-sends the first one's text, so it reads it from cache at a tenth of the price. Haiku 5.5 caches prompts from 512 tokens. The saving is small but costs one line.

### Checks (`src/lib/explain/check.ts`, pure function)

Claude's text is thrown away, and the rule line used, if any of these fail:

1. `level` differs from the rule's level.
2. Headline or summary is empty, too long, or contains an em or en dash.
3. It names one of the 21 services (or a short form such as Azure, Docker or Claude) that is not currently down, degraded, minor or unreadable. "Cloudflare Radar" the source does not count as Cloudflare the service.
4. It names a country (the names from `Intl.DisplayNames`, their parts, and common forms such as Turkey, UK, US, UAE) that has no ongoing outage in the snapshot.
5. It contains a count, in digits or words up to twenty, that is not one of the counts in the data, or a digit not in a company's incident title, or a vague count (several, dozens, thousands).
6. It uses a speculation or cause word: likely, probably, possibly, might, may, would, should, could be, expected, seems, appears, reportedly, apparently, rumor, attack, hack, cyber, because, due to, caused by. A recorded cause is written as "cause recorded as".

### Cache and cost

- `explain(facts)` is a `"use cache: remote"` function, so all Vercel instances share it. `facts` is the level, the sorted names of places and services that are down or degraded, the unreadable sources, and the minor names. The cache key is those facts, so Claude is called only when they change. The same facts reuse the same text for up to 24 hours (`cacheLife({ stale: 3600, revalidate: 86400, expire: 86400 })`).
- Expected cost: one run is about 3,500 input and 700 output tokens, about $0.0007. A few changes a day is under $0.10 a month. Worst case, if the facts changed on every 5 minute data refresh all month, is about $6, which the $5 monthly spend limit on the Console stops. When the limit is hit, calls fail and the rule line shows.
- Why not a strict hourly timer: it would show the rule line for up to an hour after every change, because a line written for old facts is never shown.

### When it fails

Key missing (no call is made and nothing is logged), API error, timeout, refusal, `max_tokens` stop, more than 3 requests, or a failed check: the hero shows the rule line and no summary. The server logs one line with the reason (error class or the check that failed), never the key and never the text. Failures are not cached, so the next refresh tries again.

### On the page

- The word: unchanged (rule).
- The line under the word: Claude's headline, or the rule line on failure.
- Under it, Claude's summary in smaller text, with a note: "Written by Claude from the sources on this page." (proposed copy, needs Anthony's OK).
- The facts row below the band is unchanged and stays rule-built, so every claim in Claude's text has a linked row on the page.

### Secrets

`ANTHROPIC_API_KEY` in `.env.local` and Vercel (Production and Preview). Read only in `src/lib/explain/client.ts`, which imports `server-only`. The bundle check also looks for `ANTHROPIC_API_KEY`, `sk-ant-` and the key value.

### Analytics (detour, not a plan step)

- Vercel Web Analytics (`@vercel/analytics/next`) and Google Analytics 4 (`@next/third-parties/google`), both in `src/app/layout.tsx`.
- GA4 loads only when `NEXT_PUBLIC_GA_ID` is set (Vercel Production and Preview, and `.env.local`). The ID is public, not a secret.
- No consent banner, by Anthony's call: a not-for-profit learning project.
- Tests: `src/app/layout.test.tsx` checks both load, and GA4 stays out without the ID.

## Files

```
src/lib/explain/facts.ts    snapshot -> facts (the cache key) and the two tool outputs
src/lib/explain/tools.ts    tool definitions and the handlers that answer from facts
src/lib/explain/client.ts   the API call and tool loop, server only
src/lib/explain/check.ts    the checks above, pure function
src/lib/explain/loop.ts     system prompt, structured answer, the tool loop (takes the client, so tests mock it)
src/lib/explain/explain.ts  cached entry point, returns { headline, summary } or null
src/lib/explain/samples.live.test.ts  real calls on saved snapshots and the live one, printed for review (LIVE_SAMPLES=1)
```

### Tests

- `check`: passes a good answer; fails each of the 6 checks with one case each.
- Tool loop with the SDK mocked: answers `get_outages` and `get_service_status` from facts; a correct answer goes through; API error, timeout, refusal, `max_tokens` and a 4th request each return null.
- `facts`: two snapshots that differ only in times or incident ids give the same key.
- Missing key returns null with no API call.
- Page: shows Claude's headline and summary when given; the rule line and no summary when null.
- Secrets: `ANTHROPIC_API_KEY` is read in one server-only file; the bundle check covers it.
- Manual: run the live samples (`samples.live.test.ts`, skipped unless `LIVE_SAMPLES=1`) on the 2026-12-09 capture, an all-clear snapshot, an everything-down snapshot and the live data. Anthony reads the results before anything ships.

## Files

```
src/app/page.tsx              page, server component
src/components/               hero, status-panel, outage-list, signup-form, footer, tracker
src/components/ui/            shadcn/ui parts
src/content/copy.ts           all page copy, typed as PageCopy (Contentful in step 2)
src/data/types.ts             the data types
src/data/sample.ts            typed sample data, a real capture from 2026-12-09
src/data/getSnapshot.ts       the only function the page calls for data, cached 5 minutes
src/data/live.ts              reads every feed in parallel, never throws
src/data/services.ts          the 21 services and their feeds
src/data/feeds/               one parser per feed format
src/data/outages/             Radar, IODA, and joining their rows
src/data/__fixtures__/        real responses for parser tests
src/lib/status.ts             status at a moment, and the 7 day timeline
src/lib/verdict.ts            verdict rule, pure function
src/lib/verdictLine.ts        turns the verdict into sentences from the copy file
src/lib/validateSignup.ts     signup validation, pure function, used by the form and the route
src/lib/hubspot.ts            builds and sends the HubSpot submission, server only
src/app/api/signup/route.ts   signup endpoint
scripts/fetch-snapshot.py     rebuilds the sample capture from the real feeds
```

Copy and data never import each other. Components take both as props.

## Data types

The source of truth is `src/data/types.ts`. The shape:

- `Level` is `up`, `minor`, `degraded` or `down`. `Status` adds `unknown` for a feed that could not be read.
- `Service` has `incidents[]`, each with a level, title, start, end and link. Its status at any moment is the worst open incident.
- `Outage` is a measured outage in a country or on one network, with scope, cause, start, end and source.
- `Snapshot` holds `checkedAt`, the 7 day window, `services` and `outages`.
- Every service, incident and outage carries a `Source` or a link.

Why `minor` exists: on 2026-12-09 Twilio had 42 minor notices in 7 days and Cloudflare 24. Without a minor level both would show as broken all the time. Mapping from Statuspage feeds: `minor` impact is minor, `major` is degraded, `critical` is down.

## Design

Decided 2026-12-09: a standard status page look, built from proven parts.

- Components: shadcn/ui (button, input, checkbox, label, table, badge).
- Status rows: Tremor's Tracker, copied into `src/components/tracker.tsx`. Each service shows 7 days as 42 blocks of 4 hours.
- Status is always written in words next to the colour. Each row opens to the company's own notices, with links.
- Places: only places with a measured outage are listed, in the outages table. There is no world-region row.

## Test plan

Runner: Vitest with React Testing Library. `tsc --noEmit` must pass. Each step adds its tests in the same pull request.

| Step | Tests |
|------|-------|
| 1 day 1 | `verdict`: all up, one degraded, one down, empty lists. Each section renders from sample data. Status is shown as text, not color alone. Every region, service and outage renders a source link. `validateSignup`: bad email, no services, no consent, valid. Form shows errors and never sends |
| 1 days 2 to 3 | See "Tests for this step" under Live data |
| 2 Content | Contentful response maps to `PageCopy`. Missing field falls back to `copy.ts` |
| 3 Signups | Server rejects a post without consent. HubSpot call is mocked: correct payload, error path shown to the user |
| 4 Explain | See Explain (step 4), Tests |
| 5 Tests | 15 saved snapshots, each with an expected verdict level. Eval runs in GitHub Actions on push |
| 6 Tools | MCP tools "is this service down?" and "what broke today?" return snapshot data for fixtures |
| 7 Skill | The add-a-service skill produces a service whose parser test passes |

Manual check each step: page loads on the Vercel URL, works by keyboard, readable at 375px wide.

## Out of scope

News, headlines, predictions, user accounts, sending alert emails (signup only collects), paid tiers, our own up or down checks of each service (revisit after step 1).

## Decided at design time

How regions are shown (six world regions, or only places with an active outage) is a UI choice, made when Anthony sees the page. The data supports both: every outage keeps its country code and its world region. A region is never shown as `down` because of one country; the affected country is named.
