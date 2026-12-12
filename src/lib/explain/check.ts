import type { Facts } from "./facts";

export type Answer = { level: string; headline: string; summary: string };
export type CheckResult = { ok: true } | { ok: false; reason: string };

const SPECULATION =
  /\b(likely|unlikely|probably|possibly|perhaps|might|may|maybe|could be|would|should|expected|expects?|seems?|appears?|looks?|reportedly|presumably|apparently|potentially|suspected|rumou?rs?|attacks?|hack(ed|ers?|ing)?|cyber\w*|because|due to|caused by)\b/i;
const DASH = /[‒-―]|\s-\s/;
const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};
const VAGUE_COUNTS = /\b(dozens?|hundreds?|thousands?|millions?|several|numerous|countless)\b/i;

/** Names people write that Intl.DisplayNames does not give. */
const COUNTRY_EXTRAS = [
  "Turkey", "Burma", "Myanmar", "Ivory Coast", "Czech Republic", "UK", "U.K.", "Britain", "Great Britain", "US", "U.S.", "USA",
  "America", "United States of America", "UAE", "Emirates", "Congo", "DRC", "Bosnia", "Herzegovina", "Hong Kong", "Macau", "Macao",
  "Trinidad", "Tobago", "Korea", "Holland", "Swaziland", "Cape Verde", "East Timor", "Vatican", "Palestine", "Gaza",
];
const COUNTRIES: string[] = (() => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const out = new Set<string>(COUNTRY_EXTRAS);
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      let name: string | undefined;
      try {
        name = names.of(code);
      } catch {
        continue;
      }
      if (!name || name === code || /unknown/i.test(name)) continue;
      out.add(name);
      // "Congo - Kinshasa", "Bosnia & Herzegovina", "Myanmar (Burma)", "Hong Kong SAR China"
      for (const part of name.split(/\s+-\s+|\s*&\s*|\s*\(|\)|\s+SAR\b/)) if (part.trim().length > 2) out.add(part.trim());
    }
  return [...out];
})();

/** Short forms people would write for each service. */
const SERVICE_ALIASES: Record<string, string[]> = {
  AWS: ["Amazon Web Services", "Amazon"],
  "Google Cloud": ["Google"],
  "Google Workspace": ["Google", "Gmail"],
  "Microsoft Azure": ["Azure", "Microsoft"],
  "Claude (Anthropic)": ["Claude", "Anthropic"],
  "Twilio and SendGrid (messaging)": ["Twilio", "SendGrid"],
  "Docker Hub (code registry)": ["Docker"],
};
const aliases = (name: string) => {
  const base = name.replace(/\s*\(.*\)\s*$/, "");
  return [...new Set([name, base, ...base.split(" and "), ...(SERVICE_ALIASES[name] ?? [])])].filter((n) => n.length > 1);
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-word, case-sensitive: "Slack" the service, not "slack" the word; "US" the country, not "us". */
const has = (text: string, phrase: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(phrase)}($|[^\\p{L}\\p{N}])`, "u").test(text);

/**
 * Claude's text ships only if every service, country and count it names is in the facts it was given,
 * it agrees with the rule's level, and it does not guess. SPEC.md, Explain (step 4), Checks.
 */
export function checkAnswer(answer: Answer, facts: Facts, allServiceNames: string[]): CheckResult {
  if (typeof answer?.headline !== "string" || typeof answer?.summary !== "string") return { ok: false, reason: "shape" };
  if (answer.level !== facts.level) return { ok: false, reason: "level" };
  if (!answer.headline.trim() || !answer.summary.trim()) return { ok: false, reason: "empty" };
  if (answer.headline.length > 140 || answer.summary.length > 400) return { ok: false, reason: "length" };
  if ((answer.summary.match(/[.!?](\s|$)/g) ?? []).length > 3) return { ok: false, reason: "length" };
  const text = `${answer.headline} ${answer.summary}`;
  if (DASH.test(text)) return { ok: false, reason: "dash" };
  if (SPECULATION.test(text)) return { ok: false, reason: "speculation" };

  // Services: only those with trouble, minor notices or unreadable feeds. Source names are not services.
  const s = facts.services;
  const allowedServices = [...s.trouble.map((t) => t.name), ...s.minorNotices, ...s.unreadable].flatMap(aliases);
  let serviceText = text;
  for (const src of [...facts.outages.sourcesRead, ...facts.outages.sourcesUnreadable]) serviceText = serviceText.split(src).join(" ");
  for (const name of allServiceNames)
    for (const alias of aliases(name)) if (has(serviceText, alias) && !allowedServices.includes(alias)) return { ok: false, reason: "service" };

  // Countries: only places with an ongoing outage.
  const placesText = facts.outages.places.map((p) => `${p.place} ${p.country ?? ""}`).join(" | ");
  for (const country of COUNTRIES) if (has(text, country) && !has(placesText, country)) return { ok: false, reason: "country" };

  // Numbers: only counts from the facts, or digits inside the company's own incident titles.
  const read = s.total - s.unreadable.length;
  const counts = new Set([s.total, read, s.trouble.length, s.minorNotices.length, s.unreadable.length, facts.outages.places.length,
    s.total - s.trouble.length, read - s.trouble.length, read - s.trouble.length - s.minorNotices.length,
    s.trouble.filter((t) => t.status === "major outage").length, s.trouble.filter((t) => t.status === "major trouble").length]);
  const titleDigits = s.trouble.flatMap((t) => t.incidents.join(" ").match(/\d+/g) ?? []);
  for (const n of text.match(/\d+/g) ?? []) if (!counts.has(Number(n)) && !titleDigits.includes(n)) return { ok: false, reason: "number" };
  for (const [word, n] of Object.entries(NUMBER_WORDS)) if (new RegExp(`\\b${word}\\b`, "i").test(text) && !counts.has(n)) return { ok: false, reason: "number" };
  if (VAGUE_COUNTS.test(text)) return { ok: false, reason: "number" };
  return { ok: true };
}
