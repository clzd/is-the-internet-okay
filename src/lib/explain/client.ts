import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/** The only place the Anthropic key is read. Never logged, never sent to the browser. */
export function claudeClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey, timeout: 10_000, maxRetries: 0 });
}
