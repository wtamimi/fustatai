// shadcn/ui "Attachment": https://ui.shadcn.com/docs/components/radix/attachment (small, horizontal)
import * as React from "react"

import { cn } from "@/shared/lib/utils"

function Attachment({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment"
      className={cn("flex w-fit max-w-full min-w-0 items-center gap-2 rounded-lg border bg-card p-1.5 text-xs text-card-foreground", className)}
      {...props}
    />
  )
}

function AttachmentMedia({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-media"
      className={cn("flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted [&_img]:size-full [&_img]:object-cover [&_svg]:size-4", className)}
      {...props}
    />
  )
}

function AttachmentTitle({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="attachment-title" className={cn("block max-w-48 min-w-0 truncate pr-1 font-medium", className)} {...props} />
}

export { Attachment, AttachmentMedia, AttachmentTitle }
