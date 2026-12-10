import "server-only";

/** The only place the HubSpot ids are read. They are not passwords, but they stay out of the repo and the browser. */
export type HubspotConfig = { portalId: string; formGuid: string; subscriptionTypeId: number };

export function hubspotConfig(): HubspotConfig | undefined {
  const portalId = process.env.HUBSPOT_PORTAL_ID?.trim();
  const formGuid = process.env.HUBSPOT_FORM_GUID?.trim();
  const sub = Number(process.env.HUBSPOT_SUBSCRIPTION_TYPE_ID?.trim());
  if (!portalId || !formGuid || !Number.isInteger(sub) || sub <= 0) return undefined;
  return { portalId, formGuid, subscriptionTypeId: sub };
}

export type Signup = { email: string; services: string[] };
export type Page = { uri: string; name: string };

export const submitUrl = (c: HubspotConfig) =>
  `https://api.hsforms.com/submissions/v3/integration/submit/${encodeURIComponent(c.portalId)}/${encodeURIComponent(c.formGuid)}`;

/** HubSpot's v3 form submission body. No hutk cookie, no IP. */
export function buildSubmission(s: Signup, c: HubspotConfig, consentText: string, page: Page) {
  return {
    fields: [
      { objectTypeId: "0-1", name: "email", value: s.email.trim() },
      { objectTypeId: "0-1", name: "watched_services", value: s.services.join(";") },
    ],
    context: { pageUri: page.uri, pageName: page.name },
    legalConsentOptions: {
      consent: {
        consentToProcess: true,
        text: consentText,
        communications: [{ value: true, subscriptionTypeId: c.subscriptionTypeId, text: consentText }],
      },
    },
  };
}

export const TIMEOUT_MS = 8000;

/** One try, no retries. Never throws. Logs only the status code or error name, never the body, the email or the ids. */
export async function submitToHubspot(s: Signup, c: HubspotConfig, consentText: string, page: Page, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl(submitUrl(c), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildSubmission(s, c, consentText, page)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.status === 200 || res.status === 204) return true;
    console.error(`HubSpot signup failed: status ${res.status}`);
    return false;
  } catch (e) {
    const name = typeof e === "object" && e !== null && "name" in e && typeof e.name === "string" ? e.name : "unknown error";
    console.error(`HubSpot signup failed: ${name}`);
    return false;
  }
}
