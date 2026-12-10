import "server-only";

/** The only place the Cloudflare token is read. Never logged, never sent to the browser. */
export const radarToken = (): string | undefined => process.env.CLOUDFLARE_API_TOKEN || undefined;
