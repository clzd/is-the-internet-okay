import { copy } from "@/content/copy";
import { SERVICES } from "@/data/services";
import { hubspotConfig, submitToHubspot } from "@/lib/hubspot";
import { validateSignup } from "@/lib/validateSignup";

type Body = { email?: unknown; services?: unknown; consent?: unknown; company?: unknown };

/** Signup endpoint. Checks the form again on the server, then sends it to HubSpot. */
export async function POST(request: Request): Promise<Response> {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return Response.json({ ok: false, error: "invalid" }, { status: 400 });

  // Honeypot: people never see this field, bots fill it. Pretend it worked and send nothing.
  if (typeof body.company === "string" && body.company.trim() !== "") return Response.json({ ok: true });

  const input = {
    email: typeof body.email === "string" ? body.email : "",
    services: Array.isArray(body.services) && body.services.every((s) => typeof s === "string") ? [...new Set(body.services as string[])] : [],
    consent: body.consent === true,
  };
  const check = validateSignup(input, SERVICES.map((s) => s.id));
  if (!check.ok) return Response.json({ ok: false, error: "invalid", errors: check.errors }, { status: 400 });

  const config = hubspotConfig();
  if (!config) return Response.json({ ok: false, error: "not-configured" }, { status: 502 });

  const origin = new URL(request.url).origin;
  const sent = await submitToHubspot(input, config, copy.signup.consent, { uri: `${origin}/`, name: copy.site.title });
  return sent ? Response.json({ ok: true }) : Response.json({ ok: false, error: "failed" }, { status: 502 });
}
