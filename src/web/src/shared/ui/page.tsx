import { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

/** The width and spacing shared by the pages that aren't full-bleed. */
function Page({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8", className)} {...props} />
}

function PageIntro({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
        {children && <p className="max-w-2xl text-muted-foreground">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="text-primary [&_svg]:size-9">{icon}</div>
      <h2 className="text-lg font-medium">{title}</h2>
      {children && <p className="max-w-md text-muted-foreground">{children}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}

export { EmptyState, Page, PageIntro }
