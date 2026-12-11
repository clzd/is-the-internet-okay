import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { sampleSnapshot } from "@/data/sample";
import type { Snapshot } from "@/data/types";
import { checkAnswer } from "./check";
import { EXPLAIN_CACHE, explainNow } from "./explain";
import { toFacts } from "./facts";
import { MAX_REQUESTS, runExplain } from "./loop";

const live: Snapshot = { ...sampleSnapshot, sample: false };
const facts = toFacts(live);
const names = live.services.map((s) => s.name);
const placeDown = facts.outages.places.find((p) => p.nationwide)!.place;

const good = { level: facts.level, headline: `${placeDown} has a nationwide outage.`, summary: `Cloudflare Radar measured a nationwide outage in ${placeDown}.` };

describe("checkAnswer", () => {
  it("passes an answer that only names what the facts hold", () => {
    expect(checkAnswer(good, facts, names)).toEqual({ ok: true });
  });
  it.each([
    ["level", { ...good, level: "ok" }],
    ["length", { ...good, headline: "x".repeat(141) }],
    ["empty", { ...good, summary: " " }],
    ["dash", { ...good, summary: `${placeDown} is down — nationwide.` }],
    ["speculation", { ...good, summary: "The outage is likely caused by weather." }],
    ["service", { ...good, summary: "Zoom reports a major outage." }],
    ["country", { ...good, summary: "Germany has a nationwide outage." }],
    ["number", { ...good, summary: `${placeDown} has been down for 37 hours.` }],
  ])("fails on %s", (reason, answer) => {
    expect(checkAnswer(answer, facts, names)).toEqual({ ok: false, reason });
  });
  it("accepts a short form of a service name only when that service is in the facts", () => {
    const withClaude = { ...facts, services: { ...facts.services, minorNotices: ["Claude (Anthropic)"] } };
    const answer = { ...good, summary: "Claude has a minor notice open." };
    expect(checkAnswer(answer, withClaude, names)).toEqual({ ok: true });
    const without = { ...facts, services: { ...facts.services, minorNotices: [], trouble: [], unreadable: [] } };
    expect(checkAnswer(answer, without, names)).toEqual({ ok: false, reason: "service" });
  });
});

describe("toFacts", () => {
  it("gives the same key when only times change", () => {
    const later = { ...live, checkedAt: new Date(Date.parse(live.checkedAt) + 60_000).toISOString(), outages: live.outages.map((o) => ({ ...o, id: `${o.id}-x`, source: { ...o.source, fetchedAt: "2030-01-01T00:00:00Z" } })) };
    expect(JSON.stringify(toFacts(later))).toBe(JSON.stringify(facts));
  });
  it("holds no times, so nothing in it changes every refresh", () => {
    expect(JSON.stringify(facts)).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
});

type Res = Partial<Anthropic.Message>;
const toolUse = (name: string, id: string) => ({ type: "tool_use", id, name, input: {} }) as Anthropic.ToolUseBlock;
const reply = (json: object): Res => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(json), citations: null } as Anthropic.TextBlock] });
const fake = (...responses: (Res | Error)[]) => {
  const create = vi.fn();
  for (const r of responses) r instanceof Error ? create.mockRejectedValueOnce(r) : create.mockResolvedValueOnce(r);
  return { messages: { create } } as unknown as Anthropic & { messages: { create: ReturnType<typeof vi.fn> } };
};

describe("tool loop", () => {
  it("answers both tools from the facts and returns Claude's checked text", async () => {
    const client = fake({ stop_reason: "tool_use", content: [toolUse("get_outages", "a"), toolUse("get_service_status", "b")] }, reply(good));
    await expect(explainNow(facts, names, client)).resolves.toEqual({ headline: good.headline, summary: good.summary });
    const second = client.messages.create.mock.calls[1][0];
    const results = second.messages[2].content;
    expect(results[0]).toMatchObject({ tool_use_id: "a", content: JSON.stringify(facts.outages), is_error: false });
    expect(results[1]).toMatchObject({ tool_use_id: "b", content: JSON.stringify(facts.services), is_error: false });
    expect(second).toMatchObject({ model: "claude-haiku-5-5", max_tokens: 1024, cache_control: { type: "ephemeral" }, output_config: { effort: "low" } });
  });

  it("rejects text that fails a check", async () => {
    await expect(explainNow(facts, names, fake(reply({ ...good, summary: "Germany is down." })))).rejects.toThrow("check country");
  });

  it.each([
    ["an API error", new Anthropic.InternalServerError(500, undefined, "boom", new Headers())],
    ["a timeout", new Anthropic.APIConnectionTimeoutError()],
  ])("fails on %s", async (_, err) => {
    await expect(runExplain(fake(err), facts)).rejects.toBeInstanceOf(Error);
  });

  it.each(["refusal", "max_tokens"])("fails on a %s stop", async (stop) => {
    await expect(runExplain(fake({ stop_reason: stop as Anthropic.StopReason, content: [] }), facts)).rejects.toThrow(`stop ${stop}`);
  });

  it(`stops after ${MAX_REQUESTS} requests`, async () => {
    const again = { stop_reason: "tool_use", content: [toolUse("get_outages", "a")] } as Res;
    const client = fake(again, again, again, reply(good));
    await expect(runExplain(client, facts)).rejects.toThrow("too many requests");
    expect(client.messages.create).toHaveBeenCalledTimes(MAX_REQUESTS);
  });

  it("makes no call without a key", async () => {
    await expect(explainNow(facts, names, null)).rejects.toThrow("no key");
  });
});

describe("cache", () => {
  it("reuses the same facts' text for up to a day", () => {
    expect(EXPLAIN_CACHE).toEqual({ stale: 3600, revalidate: 86400, expire: 86400 });
  });
});
