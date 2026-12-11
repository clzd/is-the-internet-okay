import { cacheLife } from "next/cache";
import { checkAnswer } from "./check";
import { claudeClient } from "./client";
import type { Facts } from "./facts";
import { ExplainFailure, runExplain } from "./loop";

export type Explanation = { headline: string; summary: string };

/** Same facts reuse the same text for up to a day. SPEC.md, Explain (step 4), Cache and cost. */
export const EXPLAIN_CACHE = { stale: 3600, revalidate: 86400, expire: 86400 } as const;

/** Throws on failure, because a thrown error is not cached, so the next refresh tries again. */
async function cachedExplain(facts: Facts, serviceNames: string[]): Promise<Explanation> {
  "use cache: remote";
  cacheLife(EXPLAIN_CACHE);
  try {
    return await explainNow(facts, serviceNames);
  } catch (e) {
    // Logged here: errors that leave a cached function lose their name and message in production.
    console.warn(`explain: fell back to the rule line (${reasonOf(e)})`);
    throw e;
  }
}

/** Uncached: one run plus the checks. Exported for tests and the sample script. */
export async function explainNow(facts: Facts, serviceNames: string[], client = claudeClient()): Promise<Explanation> {
  if (!client) throw new ExplainFailure("no key");
  const answer = await runExplain(client, facts);
  const check = checkAnswer(answer, facts, serviceNames);
  if (!check.ok) throw new ExplainFailure(`check ${check.reason}`);
  return { headline: answer.headline, summary: answer.summary };
}

/** Claude's headline and summary, or null, and the page shows the rule line. */
export async function explain(facts: Facts, serviceNames: string[]): Promise<Explanation | null> {
  // No key (local dev, CI build): skip quietly, no call and nothing cached.
  if (!claudeClient()) return null;
  try {
    return await cachedExplain(facts, serviceNames);
  } catch {
    return null;
  }
}

function reasonOf(e: unknown): string {
  if (e instanceof ExplainFailure) return e.message;
  return e instanceof Error ? e.name : "unknown error";
}
