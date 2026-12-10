"""Builds design/sample-snapshot.json from the real public feeds. Sample for the design specimen only."""
import json, os, sys, time, urllib.request, datetime as dt, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
NOW = dt.datetime.now(dt.timezone.utc); START = NOW - dt.timedelta(days=7)
def get(url, headers=None):
    req = urllib.request.Request(url, headers={"User-Agent": "is-the-internet-okay design sample", **(headers or {})})
    with urllib.request.urlopen(req, timeout=20) as r: return r.read()
def iso(d): return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
def parse(s):
    if not s: return None
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
SP = "statuspage"
SERVICES = [
 ("aws","AWS","cloud","aws","https://health.aws.amazon.com/public/currentevents","https://health.aws.amazon.com/health/status"),
 ("gcp","Google Cloud","cloud","google","https://status.cloud.google.com/incidents.json","https://status.cloud.google.com"),
 ("azure","Microsoft Azure","cloud","rss","https://azure.status.microsoft/en-us/status/feed/","https://azure.status.microsoft"),
 ("cloudflare","Cloudflare","network",SP,"https://www.cloudflarestatus.com","https://www.cloudflarestatus.com"),
 ("akamai","Akamai","network",SP,"https://status.akamai.com","https://www.akamaistatus.com"),
 ("github","GitHub","developer",SP,"https://www.githubstatus.com","https://www.githubstatus.com"),
 ("vercel","Vercel","developer",SP,"https://www.vercel-status.com","https://www.vercel-status.com"),
 ("slack","Slack","work","slack","https://slack-status.com/api/v2.0.0/current","https://slack-status.com"),
 ("zoom","Zoom","work",SP,"https://status.zoom.us","https://www.zoomstatus.com"),
 ("workspace","Google Workspace","work","google","https://www.google.com/appsstatus/dashboard/incidents.json","https://www.google.com/appsstatus/dashboard/"),
 ("stripe","Stripe","payments",SP,"https://www.stripestatus.com","https://www.stripestatus.com"),
 ("square","Square","payments",SP,"https://www.issquareup.com","https://www.issquareup.com"),
 ("openai","OpenAI","ai",SP,"https://status.openai.com","https://status.openai.com"),
 ("claude","Claude","ai",SP,"https://status.claude.com","https://status.claude.com"),
 ("discord","Discord","community",SP,"https://discordstatus.com","https://discordstatus.com"),
 ("reddit","Reddit","community",SP,"https://www.redditstatus.com","https://www.redditstatus.com"),
 ("digicert","DigiCert","foundations",SP,"https://status.digicert.com","https://status.digicert.com"),
 ("godaddy","GoDaddy","foundations",SP,"https://status.godaddy.com","https://status.godaddy.com"),
 ("twilio","Twilio and SendGrid","foundations",SP,"https://status.twilio.com","https://status.twilio.com"),
 ("npm","npm","foundations",SP,"https://status.npmjs.org","https://status.npmjs.org"),
 ("docker","Docker Hub","foundations",SP,"https://www.dockerstatus.com","https://www.dockerstatus.com"),
]
def keep(s, e): return (e is None or e >= START) and s <= NOW
def statuspage(base):
    d = json.loads(get(base + "/api/v2/incidents.json")); out = []
    for i in d["incidents"]:
        s = parse(i.get("started_at") or i["created_at"]); e = parse(i.get("resolved_at"))
        if i.get("impact") in (None, "none", "maintenance") or not keep(s, e): continue
        out.append({"title": i["name"], "level": {"critical": "down", "major": "degraded"}.get(i["impact"], "minor"),
                    "startedAt": iso(s), "endedAt": iso(e) if e else None, "url": i.get("shortlink") or base})
    return out
def google(url, page):
    out = []
    for i in json.loads(get(url)):
        imp = i.get("status_impact")
        s = parse(i["begin"]); e = parse(i.get("end"))
        if imp not in ("SERVICE_DISRUPTION", "SERVICE_OUTAGE") or not keep(s, e): continue
        out.append({"title": (i.get("external_desc") or "").strip().split("\n")[0][:140], "level": "down" if imp == "SERVICE_OUTAGE" else "degraded",
                    "startedAt": iso(s), "endedAt": iso(e) if e else None, "url": page.rstrip("/") + "/" + i.get("uri", "").lstrip("/") if i.get("uri") else page})
    return out
def aws(url, page):
    raw = get(url); txt = raw.decode("utf-16") if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else raw.decode("utf-8")
    out = []
    for i in json.loads(txt):
        s = dt.datetime.fromtimestamp(int(i["date"]), dt.timezone.utc)
        ended = str(i.get("status")) == "0"
        if not keep(s, None if not ended else s): continue
        out.append({"title": (i.get("summary") or i.get("service_name") or "AWS event")[:140], "level": "degraded", "startedAt": iso(s), "endedAt": None if not ended else iso(s), "url": page})
    return out
def slack(url, page):
    d = json.loads(get(url)); out = []
    for i in d.get("active_incidents", []):
        if i.get("type") not in ("incident", "outage"): continue
        out.append({"title": i["title"], "level": "down" if i["type"] == "outage" else "degraded", "startedAt": iso(parse(i["date_created"])), "endedAt": None, "url": i.get("url", page)})
    return out
def rss(url, page):
    out = []
    for it in ET.fromstring(get(url)).iter("item"):
        s = parsedate_to_datetime(it.findtext("pubDate"))
        if keep(s, s): out.append({"title": it.findtext("title")[:140], "level": "degraded", "startedAt": iso(s), "endedAt": None, "url": it.findtext("link") or page})
    return out
services = []
for sid, name, cat, fmt, feed, page in SERVICES:
    try:
        inc = {"statuspage": lambda: statuspage(feed), "google": lambda: google(feed, page), "aws": lambda: aws(feed, page), "slack": lambda: slack(feed, page), "rss": lambda: rss(feed, page)}[fmt]()
        err = None
    except Exception as ex:
        inc, err = [], str(ex)[:80]
    inc.sort(key=lambda i: i["startedAt"])
    if fmt == "aws": inc, err = [], "AWS feed format not parsed in this sample"
    services.append({"id": sid, "name": name, "category": cat, "reachable": err is None, "incidents": inc,
                     "source": {"name": page.split("//")[1].strip("/"), "url": page, "fetchedAt": iso(NOW)}})
    print(f"{name:22} {'ERR '+err if err else len(inc)}", file=sys.stderr)
tok = os.environ.get("CLOUDFLARE_API_TOKEN"); places = []
d = json.loads(get("https://api.cloudflare.com/client/v4/radar/annotations/outages?limit=50&dateRange=7d", {"Authorization": "Bearer " + tok}))
for a in d["result"]["annotations"]:
    s = parse(a["startDate"]); e = parse(a.get("endDate"))
    if not keep(s, e): continue
    names = [x["name"] for x in a.get("locationsDetails", [])] or [x["name"] for x in a.get("asnsDetails", [])]
    nat = (a.get("outage") or {}).get("outageType") == "NATIONWIDE"
    asn = a.get("asnsDetails") or []
    places.append({"id": "radar-" + a["id"], "name": ", ".join(names) if a.get("locations") else (asn[0]["name"].title() if asn else "Unknown network"),
                   "kind": "country" if a.get("locations") else "network", "country": (asn[0].get("location") or {}).get("name") if asn and not a.get("locations") else None,
                   "level": "down" if nat else "degraded", "scope": (a.get("outage") or {}).get("outageType"), "cause": (a.get("outage") or {}).get("outageCause"),
                   "description": a["description"], "startedAt": iso(s), "endedAt": iso(e) if e else None,
                   "source": {"name": "Cloudflare Radar", "url": a.get("linkedUrl") or "https://radar.cloudflare.com/outage-center", "fetchedAt": iso(NOW)}})
    print("place", places[-1]["name"], places[-1]["level"], places[-1]["startedAt"], places[-1]["endedAt"], file=sys.stderr)
json.dump({"sample": True, "checkedAt": iso(NOW), "windowStart": iso(START), "places": places, "services": services}, open(os.path.join(os.path.dirname(__file__), "..", "src", "data", "sample-snapshot.json"), "w"), indent=1)
