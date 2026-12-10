/** One shared fetch every 5 minutes at most (SPEC.md, Live data). */
export const SNAPSHOT_CACHE = { stale: 300, revalidate: 300, expire: 3600 } as const;
