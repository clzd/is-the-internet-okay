import type Anthropic from "@anthropic-ai/sdk";
import type { Facts } from "./facts";
import { TOOLS, runTool } from "./tools";

export const MODEL = "claude-haiku-5-5";
export const MAX_REQUESTS = 3;

export const SYSTEM = `You write the one-line answer and a short summary for a public web page titled "Is the internet okay right now?".

Use the two tools to read the current data, then answer. Rules:
- Say only what the tool results say. Do not add causes, history, predictions, advice or background. If you mention a recorded cause, write "cause recorded as" followed by the tool's words.
- Name each place and service you rely on, exactly as the tools write them. For each place, name only the sources listed for that place.
- Do not judge the internet as a whole (no "looks fine", "mostly okay"). The answer word above your headline already does that. State what was measured and reported.
- The level is decided already. Copy it exactly from the user message.
- Never say something is fine because it is not listed unless the tool says so. If a source could not be read, say it could not be read.
- Do not mention times, dates or numbers that are not in the tool results.
- headline: one plain sentence, at most 140 characters. It sits under the big answer word (Yes, Mostly, Not entirely or Unknown), so do not repeat that word.
- summary: at most 3 short sentences, at most 400 characters. Plain English for a non-technical reader.
- No dashes of any kind between words. No words like likely, probably, may, might, would, seems, appears, looks, because or due to.
- Counts: write them as digits, and only counts you can add up from the tool results.`;

const FORMAT = {
  type: "json_schema" as const,
  schema: {
    type: "object",
    properties: {
      level: { type: "string", enum: ["ok", "mostly", "not-ok", "unknown"] },
      headline: { type: "string" },
      summary: { type: "string" },
    },
    required: ["level", "headline", "summary"],
    additionalProperties: false,
  },
};

/** Reason a run produced nothing usable. Logged, never shown. */
export class ExplainFailure extends Error {}

type Client = { messages: Pick<Anthropic["messages"], "create"> };

/** One run: Claude calls the tools, we answer them from facts, Claude returns JSON. At most 3 requests. */
export const RUN_TIMEOUT_MS = 15_000;

export async function runExplain(client: Client, facts: Facts) {
  // One deadline for the whole run, not 10 seconds per request.
  const signal = AbortSignal.timeout(RUN_TIMEOUT_MS);
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: `The level is "${facts.level}". Read the data with the tools, then write the headline and summary.` },
  ];
  for (let i = 0; i < MAX_REQUESTS; i++) {
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM,
      tools: TOOLS,
      messages,
      cache_control: { type: "ephemeral" },
      output_config: { effort: "low", format: FORMAT },
    }, { signal });
    if (res.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: res.content });
      messages.push({
        role: "user",
        content: res.content
          .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
          .map((b) => {
            const r = runTool(b.name, facts);
            return { type: "tool_result" as const, tool_use_id: b.id, content: r.content, is_error: r.isError };
          }),
      });
      continue;
    }
    if (res.stop_reason !== "end_turn") throw new ExplainFailure(`stop ${res.stop_reason}`);
    const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
    if (!text) throw new ExplainFailure("no text");
    try {
      return JSON.parse(text) as { level: string; headline: string; summary: string };
    } catch {
      throw new ExplainFailure("bad json");
    }
  }
  throw new ExplainFailure("too many requests");
}
