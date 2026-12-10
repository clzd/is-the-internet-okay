import type { Incident } from "../types";

/** The 7 day window a check covers, in epoch ms. */
export type Window = { start: number; now: number };

/** Thrown when a body cannot be read as the expected format. The service then shows as unknown. */
export class FeedError extends Error {}

export const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

export function time(value: unknown): number {
  const ms = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms)) throw new FeedError(`bad time: ${String(value)}`);
  return ms;
}

/** True when [start, end) overlaps the window. An open incident overlaps if it began before now. */
export const overlaps = (start: number, end: number | null, w: Window) => start <= w.now && (end === null || end >= w.start);

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new FeedError("not JSON");
  }
}

export const clip = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export type Parser = (text: string, page: string, w: Window) => Incident[];
