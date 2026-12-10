# Feed fixtures

Raw response bodies, saved unchanged, for parser tests. Captured 2026-12-10T12:43:57Z (UTC) with curl, user agent "is-the-internet-okay".

- statuspage-github.json: https://www.githubstatus.com/api/v2/incidents.json (captured 2026-12-10T12:43:57Z)
- statuspage-claude.json: https://status.claude.com/api/v2/incidents.json (captured 2026-12-10T12:43:57Z)
- google-cloud.json: https://status.cloud.google.com/incidents.json (captured 2026-12-10T12:43:57Z, under 300 KB, not trimmed)
- google-workspace.json: https://www.google.com/appsstatus/dashboard/incidents.json (captured 2026-12-10T12:43:57Z, under 300 KB, not trimmed)
- azure.rss: https://azure.status.microsoft/en-us/status/feed/ (captured 2026-12-10T12:43:57Z, empty channel: no active incidents at capture)
- aws.json: https://health.aws.amazon.com/public/currentevents (captured 2026-12-10T12:43:57Z, UTF-16 big-endian with BOM, bytes as served)
- slack.json: https://slack-status.com/api/v2.0.0/current (captured 2026-12-10T12:43:57Z)
- ioda-events.json: https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from=1796301839&until=1796906639 (captured 2026-12-10T12:43:57Z)
- radar-outages.json: https://api.cloudflare.com/client/v4/radar/annotations/outages?dateRange=7d&limit=50 (captured 2026-12-10T12:43:57Z, Bearer token sent, not stored)
- ioda-country.json: https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from=1796301939&until=1796906739&entityType=country (captured 2026-12-10T12:45:39Z)
- ioda-country-noextend.json: https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from=1796301939&until=1796906739&entityType=country&extendWindow=0 (captured 2026-12-10T12:45:39Z)
