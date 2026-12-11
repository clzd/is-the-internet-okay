// Fails if the Cloudflare token, the Anthropic key or the HubSpot ids, or their variable names, appear in any file sent to the browser.
// Run after `next build`. Prints only file names, never the token.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const dir = process.argv[2] ?? ".next/static"
const env = process.env
// Short numbers (portal id, subscription type id) would match by chance, so the portal id is checked
// only inside a HubSpot submit URL. The token and the form GUID are long enough to check as they are.
const needles = [
  "CLOUDFLARE_API_TOKEN", "HUBSPOT_", "api.hsforms.com", "ANTHROPIC_API_KEY", "sk-ant-",
  env.CLOUDFLARE_API_TOKEN, env.HUBSPOT_FORM_GUID, env.ANTHROPIC_API_KEY,
  env.HUBSPOT_PORTAL_ID && `submit/${env.HUBSPOT_PORTAL_ID}`,
].filter((n) => n && n.length >= 8)

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const hits = walk(dir).filter((f) => {
  const text = readFileSync(f, "latin1")
  return needles.some((n) => text.includes(n))
})
if (hits.length) {
  console.error(`Secret or its name found in browser files:\n${hits.join("\n")}`)
  process.exit(1)
}
console.log(`Checked ${walk(dir).length} browser files: no tokens, keys or HubSpot ids.`)
