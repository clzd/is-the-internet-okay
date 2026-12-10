export type Level = "up" | "minor" | "degraded" | "down";
export type Status = Level | "unknown";
export type Category =
  | "foundations" | "network" | "cloud" | "developer" | "work" | "payments" | "ai" | "community";

/** Where a claim on the page came from. Every item carries one. */
export type Source = { name: string; url: string; fetchedAt: string };

export type Incident = {
  title: string;
  level: Exclude<Level, "up">;
  startedAt: string;
  endedAt: string | null;
  url: string;
};

/** Self-reported by the company on its own status page. */
export type Service = {
  id: string;
  name: string;
  category: Category;
  /** false when the feed could not be read. The page then claims nothing. */
  readable: boolean;
  incidents: Incident[];
  source: Source;
};

/** Measured from outside by Cloudflare Radar (and later IODA). */
export type Outage = {
  id: string;
  location: string;
  kind: "country" | "network";
  country?: string;
  level: "degraded" | "down";
  scope?: string;
  cause?: string;
  startedAt: string;
  endedAt: string | null;
  source: Source;
};

export type Snapshot = {
  /** true while the page runs on a saved capture instead of live feeds. */
  sample: boolean;
  checkedAt: string;
  windowStart: string;
  services: Service[];
  outages: Outage[];
};

export type SignupInput = { email: string; services: string[]; consent: boolean };
export type SignupErrors = Partial<Record<keyof SignupInput, "email" | "services" | "consent">>;
export type SignupResult = { ok: true } | { ok: false; errors: SignupErrors };
