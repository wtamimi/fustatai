import { ReactNode } from "react"

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full flex-col gap-4 p-4">{children}</div>
}
