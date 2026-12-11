import type { Facts } from "./facts";

export type Answer = { level: string; headline: string; summary: string };
export type CheckResult = { ok: true } | { ok: false; reason: string };

const SPECULATION = /\b(likely|unlikely|probably|possibly|perhaps|might|may|could be|expected|expects?|seems?|appears?|rumou?rs?|attacks?|hack(ed|ers?|ing)?|cyber\w*)\b/i;
const DASH = /[‒-―]|\s-\s/;
const COUNTRIES: string[] = (() => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const out = new Set<string>();
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      try {
        const name = names.of(code);
        if (name && name !== code && !/unknown/i.test(name)) out.add(name);
      } catch {}
    }
  return [...out];
})();

const has = (text: string, phrase: string) =>
  new RegExp(`(^|[^\\p{L}\\p{N}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "iu").test(text);

/** Short forms people would write: "Claude" for "Claude (Anthropic)", "Twilio" and "SendGrid" for "Twilio and SendGrid (messaging)". */
const aliases = (name: string) => {
  const base = name.replace(/\s*\(.*\)\s*$/, "");
  return [...new Set([name, base, ...base.split(" and ")])].filter((n) => n.length > 1);
};

/**
 * Claude's text ships only if every service, country and number it names is in the facts it was given,
 * it agrees with the rule's level, and it does not guess. SPEC.md, Explain (step 4), Checks.
 */
export function checkAnswer(answer: Answer, facts: Facts, allServiceNames: string[]): CheckResult {
  const text = `${answer.headline} ${answer.summary}`;
  const known = JSON.stringify(facts);
  if (answer.level !== facts.level) return { ok: false, reason: "level" };
  if (!answer.headline.trim() || !answer.summary.trim()) return { ok: false, reason: "empty" };
  if (answer.headline.length > 140 || answer.summary.length > 400) return { ok: false, reason: "length" };
  if ((answer.summary.match(/[.!?](\s|$)/g) ?? []).length > 3) return { ok: false, reason: "length" };
  if (DASH.test(text)) return { ok: false, reason: "dash" };
  if (SPECULATION.test(text)) return { ok: false, reason: "speculation" };
  for (const name of allServiceNames)
    for (const alias of aliases(name)) if (has(text, alias) && !has(known, alias)) return { ok: false, reason: "service" };
  for (const country of COUNTRIES) if (has(text, country) && !has(known, country)) return { ok: false, reason: "country" };
  const numbers: string[] = known.match(/\d+/g) ?? [];
  for (const n of text.match(/\d+/g) ?? []) if (!numbers.includes(n)) return { ok: false, reason: "number" };
  return { ok: true };
}
