import type Anthropic from "@anthropic-ai/sdk";
import type { Facts } from "./facts";

/** Both tools answer from data the page already fetched. No extra network calls. */
export const TOOLS: Anthropic.Tool[] = [
  {
    name: "get_outages",
    description:
      "Ongoing internet outages in countries or on single networks, measured from traffic by Cloudflare Radar and IODA. " +
      "Also says which of those two sources could be read. A place not listed has no ongoing measured outage.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    name: "get_service_status",
    description:
      "What each watched online service reports on its own status page right now: services with a major outage or major trouble " +
      "(with the company's own incident titles), services with only minor notices, services whose feed could not be read, and the total count.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
];

export function runTool(name: string, facts: Facts): { content: string; isError: boolean } {
  if (name === "get_outages") return { content: JSON.stringify(facts.outages), isError: false };
  if (name === "get_service_status") return { content: JSON.stringify(facts.services), isError: false };
  return { content: `Unknown tool: ${name}`, isError: true };
}
