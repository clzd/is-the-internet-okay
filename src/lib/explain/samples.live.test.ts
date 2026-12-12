// @vitest-environment node
// Real Claude calls on saved and live snapshots, printed for review. Costs about a tenth of a cent.
// Run: LIVE_SAMPLES=1 node --env-file=.env.local node_modules/.bin/vitest run src/lib/explain/samples
import Anthropic from "@anthropic-ai/sdk";
import { describe, it } from "vitest";
import { buildSnapshot } from "@/data/live";
import { radarToken } from "@/data/outages/token";
import { sampleSnapshot } from "@/data/sample";
import type { Snapshot } from "@/data/types";
import { verdict } from "@/lib/verdict";
import { verdictLines } from "@/lib/verdictLine";
import { copy } from "@/content/copy";
import { checkAnswer } from "./check";
import { toFacts } from "./facts";
import { runExplain } from "./loop";

const base: Snapshot = { ...sampleSnapshot, sample: false };
const allClear: Snapshot = { ...base, outages: [], services: base.services.map((s) => ({ ...s, incidents: [] })) };
const broken: Snapshot = {
  ...base,
  services: base.services.map((s, i) =>
    i < 3 ? { ...s, incidents: [{ title: `${s.name} is unavailable for most users`, level: "down" as const, startedAt: base.windowStart, endedAt: null, url: s.source.url }] }
    : i < 5 ? { ...s, readable: false, incidents: [] } : s),
  outageSources: { ...base.outageSources, ioda: { ...base.outageSources.ioda, ok: false } },
};

describe.runIf(process.env.LIVE_SAMPLES === "1")("sample verdicts (real API)", () => {
  it("prints Claude's text for each snapshot", async () => {
    const real = new Anthropic({ timeout: 10_000, maxRetries: 0 });
    let input = 0, cached = 0, output = 0, calls = 0;
    const client = { messages: { create: async (p: Anthropic.MessageCreateParamsNonStreaming) => {
      const r = await real.messages.create(p);
      calls++; input += r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0); cached += r.usage.cache_read_input_tokens ?? 0; output += r.usage.output_tokens;
      return r;
    } } } as unknown as Anthropic;
    const live = await buildSnapshot(fetch, new Date(), radarToken());
    for (const [label, snap] of [["2026-12-09 capture", base], ["all clear", allClear], ["three down, two unreadable, IODA unreadable", broken], ["live now", live]] as const) {
      const facts = toFacts(snap);
      const v = verdict(snap);
      let out: string;
      try {
        const a = await runExplain(client, facts);
        const c = checkAnswer(a, facts, snap.services.map((s) => s.name));
        out = `${c.ok ? "PASSES CHECKS" : `REJECTED (${c.reason}), page would show the rule line`}\n  headline: ${a.headline}\n  summary:  ${a.summary}`;
      } catch (e) {
        out = `FAILED (${e instanceof Error ? e.message : e}), page would show the rule line`;
      }
      console.log(`\n=== ${label}: ${copy.verdict.words[v.level]}\n  rule line: ${verdictLines(v, copy.verdict)[0]}\n  ${out}`);
    }
    const cost = (input * 0.1 + cached * 0.01 + output * 0.5) / 1e6;
    console.log(`\n${calls} requests, ${input} input, ${cached} cached, ${output} output tokens, about $${cost.toFixed(4)}`);
  }, 120_000);
});
