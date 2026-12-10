export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export const TIMEOUT_MS = 8000;
export const USER_AGENT = "is-the-internet-okay (+https://internet.foundfixed.com)";

/** Decodes by byte order mark, so UTF-16 feeds (AWS) read the same as UTF-8 ones. */
export function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  return new TextDecoder("utf-8").decode(bytes);
}

/** GET a URL as text. Throws on timeout, network error or a non-200 status. */
export async function fetchText(fetcher: Fetcher, url: string, headers: Record<string, string> = {}): Promise<string> {
  const res = await fetcher(url, { headers: { "User-Agent": USER_AGENT, ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  return decode(new Uint8Array(await res.arrayBuffer()));
}
