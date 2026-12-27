// After shadcn/ui "Trace": https://ui.shadcn.com/docs/components/radix/trace (same parts and states, drawn for this app)
"use client"

import * as React from "react"
import { ChevronRight } from "lucide-react"

import { cn } from "@/shared/lib/utils"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/collapsible"

type TraceStatus = "running" | "error" | "pending"

function Trace({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="trace" className={cn("flex min-w-0 flex-col gap-1", className)} {...props} />
}

function TraceLine({ className, status, ...props }: React.ComponentProps<"span"> & { status?: TraceStatus }) {
  return (
    <span
      data-slot="trace-line"
      data-status={status}
      className={cn(
        "group/trace-line flex min-w-0 items-center gap-2.5 py-1 text-sm data-[status=error]:text-destructive data-[status=pending]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function TraceIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      data-slot="trace-icon"
      className={cn(
        "shrink-0 text-primary group-data-[status=error]/trace-line:text-destructive group-data-[status=pending]/trace-line:text-muted-foreground [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function TraceTitle({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="trace-title" className={cn("min-w-0 truncate group-data-[status=running]/trace-line:animate-pulse", className)} {...props} />
}

function TraceDescription({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="trace-description" className={cn("shrink-0 text-xs text-muted-foreground", className)} {...props} />
}

function TraceCollapsible(props: React.ComponentProps<typeof Collapsible>) {
  return <Collapsible data-slot="trace-collapsible" {...props} />
}

function TraceCollapsibleTrigger({ className, children, ...props }: React.ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      className={cn("group/trace-trigger flex max-w-full items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      {...props}
    >
      {children}
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground opacity-60 transition-transform group-hover/trace-trigger:opacity-100 group-data-[state=open]/trace-trigger:rotate-90" />
    </CollapsibleTrigger>
  )
}

function TraceCollapsibleContent({ className, ...props }: React.ComponentProps<typeof CollapsibleContent>) {
  return <CollapsibleContent className={cn("pt-1 pb-2 pl-6.5", className)} {...props} />
}

export { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle }
