import type { Category } from "./types";

export type FeedFormat = "statuspage" | "google" | "rss" | "aws" | "slack";

export type ServiceEntry = {
  id: string;
  name: string;
  category: Category;
  format: FeedFormat;
  /** The machine-readable feed we read. */
  feed: string;
  /** The human status page we link to. */
  page: string;
};

const sp = (id: string, name: string, category: Category, base: string, page = base): ServiceEntry => ({
  id, name, category, format: "statuspage", feed: `${base}/api/v2/incidents.json`, page,
});

/** The 21 services in SPEC.md. One entry per service. */
export const SERVICES: ServiceEntry[] = [
  { id: "aws", name: "AWS", category: "cloud", format: "aws", feed: "https://health.aws.amazon.com/public/currentevents", page: "https://health.aws.amazon.com/health/status" },
  { id: "gcp", name: "Google Cloud", category: "cloud", format: "google", feed: "https://status.cloud.google.com/incidents.json", page: "https://status.cloud.google.com" },
  { id: "azure", name: "Microsoft Azure", category: "cloud", format: "rss", feed: "https://azure.status.microsoft/en-us/status/feed/", page: "https://azure.status.microsoft" },
  sp("cloudflare", "Cloudflare", "network", "https://www.cloudflarestatus.com"),
  sp("akamai", "Akamai", "network", "https://status.akamai.com", "https://www.akamaistatus.com"),
  sp("github", "GitHub", "developer", "https://www.githubstatus.com"),
  sp("vercel", "Vercel", "developer", "https://www.vercel-status.com"),
  { id: "slack", name: "Slack", category: "work", format: "slack", feed: "https://slack-status.com/api/v2.0.0/current", page: "https://slack-status.com" },
  sp("zoom", "Zoom", "work", "https://status.zoom.us", "https://www.zoomstatus.com"),
  { id: "workspace", name: "Google Workspace", category: "work", format: "google", feed: "https://www.google.com/appsstatus/dashboard/incidents.json", page: "https://www.google.com/appsstatus/dashboard" },
  sp("stripe", "Stripe", "payments", "https://www.stripestatus.com"),
  sp("square", "Square", "payments", "https://www.issquareup.com"),
  sp("openai", "OpenAI", "ai", "https://status.openai.com"),
  sp("claude", "Claude", "ai", "https://status.claude.com"),
  sp("discord", "Discord", "community", "https://discordstatus.com"),
  sp("reddit", "Reddit", "community", "https://www.redditstatus.com"),
  sp("digicert", "DigiCert", "foundations", "https://status.digicert.com"),
  sp("godaddy", "GoDaddy", "foundations", "https://status.godaddy.com"),
  sp("twilio", "Twilio and SendGrid", "foundations", "https://status.twilio.com"),
  sp("npm", "npm", "foundations", "https://status.npmjs.org"),
  sp("docker", "Docker Hub", "foundations", "https://www.dockerstatus.com"),
];
