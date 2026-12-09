"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/** false on the server and during hydration, true once running in the browser. */
export function useInBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

/** Formats in the visitor's time zone in the browser, and in UTC before that. */
export function formatTime(iso: string, local: boolean, short = false) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    ...(short ? {} : { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
    timeZone: local ? undefined : "UTC",
    timeZoneName: short ? undefined : "short",
  }).format(new Date(iso))
}

export function LocalTime({ iso, short }: { iso: string; short?: boolean }) {
  const local = useInBrowser()
  return <time dateTime={iso}>{formatTime(iso, local, short)}</time>
}
