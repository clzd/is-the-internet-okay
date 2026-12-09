# SPEC: Is the internet okay right now?

A live status page. It shows measured outages and service status only. No news, no speculation. Every item on the page carries a `source` (name, URL, time fetched) and links to it.

Stack: Next.js (App Router), TypeScript (strict), Vercel Hobby. Free tiers only.

## Sections

| # | Section | Shows | Data source (final) | Refresh |
|---|---------|-------|---------------------|---------|
| 1 | Hero | Question as the heading, one-line verdict, "last checked" time | Step 1: rule below. Step 4: Claude API, from the same data | 5 min, then hourly in step 4 |
| 2 | Status panel | Regions and services, each `up`, `degraded` or `down`, with a source link | Regions: Cloudflare Radar outages and IODA. Services: 21 public status feeds | 5 min |
| 3 | Recent outages | Last 10 outages: where, cause, start, end or "ongoing", source link | Cloudflare Radar outages and IODA | 5 min |
| 4 | Alert signup | Email, services to watch (checkboxes), consent checkbox, submit | HubSpot Forms API (step 3). Placeholder until then: validates, sends nothing | n/a |
| 5 | Footer | Data sources with links, "last checked", repo link | Copy file | n/a |

Step 1 verdict rule (no AI): all up = "Yes." Any degraded and none down = "Mostly." Any down = "Not entirely." The line always names the count, such as "Mostly. 1 of 21 services is degraded."

Status rule for places: a country is `down` if a source lists an active nationwide outage there, `degraded` for any other active outage, else `up`. A world region is `degraded` if any country in it is not `up`, and it names those countries. A world region is never `down`. Confirmed 2026-12-09: Radar outages carry `outage.outageType` (such as NATIONWIDE), `outage.outageCause`, `locations`, `asns`, `startDate`, `endDate` and `linkedUrl`.

Second outage source: IODA (Georgia Tech), `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events`, free, no account, confirmed 2026-12-09. Radar and IODA outages are listed with their own source link and never merged into one claim. If both report the same place and time, show one row with both sources.

Measured cloud signal: Radar's `/radar/origins` API covers amazon, google, microsoft and oracle by cloud region (confirmed reachable with the token). The AWS, Google Cloud and Azure rows show it beside the self-reported status. Exact metric and thresholds are set on day 2.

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

## Files

```
src/app/page.tsx            page, server component
src/components/             Hero, StatusPanel, OutageList, SignupForm, Footer
src/content/copy.ts         all page copy, typed as PageCopy (Contentful in step 2)
src/data/types.ts           the types below
src/data/services.ts        the service list (id, name, category, feed)
src/data/sample.ts          typed sample data (step 1, day 1)
src/data/getSnapshot.ts     the only function components call for data
src/lib/verdict.ts          verdict rule, pure function
src/lib/validateSignup.ts   signup validation, pure function
```

Copy and data never import each other. Components take both as props.

## Data types

```ts
type Status = 'up' | 'degraded' | 'down';
type Source = { name: string; url: string; fetchedAt: string }; // ISO 8601

type Region  = { id: string; name: string; status: Status; source: Source };
type Category = 'cloud' | 'network' | 'developer' | 'work' | 'payments' | 'ai' | 'community' | 'foundations';
type Service = { id: string; name: string; category: Category; status: Status | 'unknown'; note?: string; source: Source };
type Outage  = { id: string; location: string; countryCode?: string; regionId?: string; cause: string; scope?: string;
                 startedAt: string; endedAt: string | null; source: Source };
type Verdict = { level: 'ok' | 'mostly' | 'not-ok'; line: string; basis: Source[] };

type Snapshot = { checkedAt: string; verdict: Verdict; regions: Region[];
                  services: Service[]; outages: Outage[] };

type SignupInput = { email: string; services: string[]; consent: boolean };
type SignupResult = { ok: true } | { ok: false; errors: Partial<Record<keyof SignupInput, string>> };

type PageCopy = {
  hero: { heading: string; lastCheckedLabel: string };
  panel: { heading: string; regionsLabel: string; servicesLabel: string;
           statusLabels: Record<Status, string> };
  outages: { heading: string; ongoingLabel: string; emptyLabel: string };
  signup: { heading: string; emailLabel: string; servicesLabel: string;
            consentLabel: string; submitLabel: string; successMessage: string };
  footer: { sourcesLabel: string; repoUrl: string };
};
```

## Design

Design happens after this spec is approved and before the scaffold.

1. Build one design sample: a single real page from the sample data, with the hero, status panel and signup form.
2. Anthony reviews it. Iterate until he gives an explicit OK.
3. Scaffold and build to the approved sample. Later steps match it.

Rules: the look is specific to this product, not a template. Status is readable without color. Works by keyboard and at 375px wide. No card grids, pill shapes, emoji decoration or generic SaaS styling. The sample also settles how regions are shown.

## Test plan

Runner: Vitest with React Testing Library. `tsc --noEmit` must pass. Each step adds its tests in the same pull request.

| Step | Tests |
|------|-------|
| 1 day 1 | `verdict`: all up, one degraded, one down, empty lists. Each section renders from sample data. Status is shown as text, not color alone. Every region, service and outage renders a source link. `validateSignup`: bad email, no services, no consent, valid. Form shows errors and never sends |
| 1 days 2 to 3 | Parsers for Radar and each of the five feed formats against saved JSON fixtures. One feed failing shows that service as "unknown, feed unreachable" and does not break the page. Cache is 5 minutes. No API token reaches the browser bundle |
| 2 Content | Contentful response maps to `PageCopy`. Missing field falls back to `copy.ts` |
| 3 Signups | Server rejects a post without consent. HubSpot call is mocked: correct payload, error path shown to the user |
| 4 Explain | Claude's verdict is rejected and the rule verdict used if it names anything not in the snapshot. Cached hourly. API failure falls back to the rule |
| 5 Tests | 15 saved snapshots, each with an expected verdict level. Eval runs in GitHub Actions on push |
| 6 Tools | MCP tools "is this service down?" and "what broke today?" return snapshot data for fixtures |
| 7 Skill | The add-a-service skill produces a service whose parser test passes |

Manual check each step: page loads on the Vercel URL, works by keyboard, readable at 375px wide.

## Out of scope

News, headlines, predictions, user accounts, sending alert emails (signup only collects), paid tiers, our own up or down checks of each service (revisit after step 1).

## Decided at design time

How regions are shown (six world regions, or only places with an active outage) is a UI choice, made when Anthony sees the page. The data supports both: every outage keeps its country code and its world region. A region is never shown as `down` because of one country; the affected country is named.
