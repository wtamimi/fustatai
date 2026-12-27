// shadcn/ui "Input Group": https://ui.shadcn.com/docs/components/radix/input-group (the parts the chat uses)
"use client"

import * as React from "react"

import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "group/input-group relative flex w-full min-w-0 flex-col rounded-xl border border-input bg-card shadow-xs transition-[color,box-shadow] outline-none",
        "has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-[3px] has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

function InputGroupAddon({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      className={cn("flex w-full items-center gap-2 px-2.5 pb-2.5 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function InputGroupButton({ type = "button", variant = "ghost", size = "icon", ...props }: React.ComponentProps<typeof Button>) {
  return <Button type={type} variant={variant} size={size} {...props} />
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn("flex-1 resize-none rounded-none border-0 bg-transparent p-3.5 text-base shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent", className)}
      {...props}
    />
  )
}

export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea }
