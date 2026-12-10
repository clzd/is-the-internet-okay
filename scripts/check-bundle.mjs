// Fails if the Cloudflare token, or its variable name, appears in any file sent to the browser.
// Run after `next build`. Prints only file names, never the token.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const dir = process.argv[2] ?? ".next/static"
const needles = ["CLOUDFLARE_API_TOKEN", process.env.CLOUDFLARE_API_TOKEN].filter((n) => n && n.length > 0)

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const hits = walk(dir).filter((f) => {
  const text = readFileSync(f, "latin1")
  return needles.some((n) => text.includes(n))
})
if (hits.length) {
  console.error(`Token found in browser files:\n${hits.join("\n")}`)
  process.exit(1)
}
console.log(`Checked ${walk(dir).length} browser files: no token.`)
