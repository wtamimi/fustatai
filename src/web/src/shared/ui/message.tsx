// shadcn/ui "Message" and "Bubble": https://ui.shadcn.com/docs/components/radix/message
import * as React from "react"

import { cn } from "@/shared/lib/utils"

function Message({ className, align = "start", ...props }: React.ComponentProps<"div"> & { align?: "start" | "end" }) {
  return (
    <div
      data-slot="message"
      data-align={align}
      className={cn("group/message relative flex w-full min-w-0 gap-2 data-[align=end]:flex-row-reverse", className)}
      {...props}
    />
  )
}

function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-content"
      className={cn("flex w-full min-w-0 flex-col gap-1.5 wrap-break-word group-data-[align=end]/message:*:data-slot:self-end", className)}
      {...props}
    />
  )
}

function MessageFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-footer"
      className={cn("flex max-w-full min-w-0 items-center gap-0.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function Bubble({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bubble"
      className={cn("w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-accent px-4 py-3 text-foreground", className)}
      {...props}
    />
  )
}

export { Bubble, Message, MessageContent, MessageFooter }
