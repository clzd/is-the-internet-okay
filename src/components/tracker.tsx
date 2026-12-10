// Tremor Tracker [v1.0.0], copied from github.com/tremorlabs/tremor (Apache-2.0).
// Changes: uses this project's cn helper, and blocks take a label for the tooltip.
"use client"

import React from "react"
import * as HoverCardPrimitives from "@radix-ui/react-hover-card"

import { cn } from "@/lib/utils"

interface TrackerBlockProps {
  key?: string | number
  color?: string
  tooltip?: string
  hoverEffect?: boolean
  defaultBackgroundColor?: string
}

const Block = ({ color, tooltip, defaultBackgroundColor, hoverEffect }: TrackerBlockProps) => {
  const [open, setOpen] = React.useState(false)
  return (
    <HoverCardPrimitives.Root open={open} onOpenChange={setOpen} openDelay={0} closeDelay={0}>
      <HoverCardPrimitives.Trigger onClick={() => setOpen(true)} asChild>
        <div className="size-full overflow-hidden px-[0.5px] transition first:rounded-l-[4px] first:pl-0 last:rounded-r-[4px] last:pr-0 sm:px-px">
          <div className={cn("size-full rounded-[1px]", color || defaultBackgroundColor, hoverEffect ? "hover:opacity-50" : "")} />
        </div>
      </HoverCardPrimitives.Trigger>
      <HoverCardPrimitives.Portal>
        <HoverCardPrimitives.Content
          sideOffset={10}
          side="top"
          align="center"
          avoidCollisions
          className="z-50 w-auto rounded-md bg-gray-900 px-2 py-1 text-sm text-white shadow-md dark:bg-gray-50 dark:text-gray-900"
        >
          {tooltip}
        </HoverCardPrimitives.Content>
      </HoverCardPrimitives.Portal>
    </HoverCardPrimitives.Root>
  )
}

interface TrackerProps extends React.HTMLAttributes<HTMLDivElement> {
  data: TrackerBlockProps[]
  defaultBackgroundColor?: string
  hoverEffect?: boolean
}

const Tracker = React.forwardRef<HTMLDivElement, TrackerProps>(
  ({ data = [], defaultBackgroundColor = "bg-gray-400 dark:bg-gray-400", className, hoverEffect, ...props }, forwardedRef) => (
    <div ref={forwardedRef} className={cn("group flex h-8 w-full items-center", className)} {...props}>
      {data.map((block, index) => (
        <Block key={block.key ?? index} defaultBackgroundColor={defaultBackgroundColor} hoverEffect={hoverEffect} {...block} />
      ))}
    </div>
  ),
)

Tracker.displayName = "Tracker"

export { Tracker, type TrackerBlockProps }
