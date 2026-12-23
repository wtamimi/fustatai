"use client";

import { CheckCircle2, Circle, FileText, ListTodo, Loader2 } from "lucide-react";
import { Button } from "@/hub/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/hub/ui/sheet";
import { useStreamContext } from "@/hub/providers/Stream";

function fileText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "content" in value) {
    const content = (value as { content: unknown }).content;
    return Array.isArray(content) ? content.join("\n") : String(content ?? "");
  }
  return JSON.stringify(value, null, 2);
}

/** A deep agent's plan (todo list) and virtual files for the current conversation. */
export function AgentWorkspace() {
  const stream = useStreamContext();
  const todos = stream.values?.todos ?? [];
  const files = Object.entries(stream.values?.files ?? {});
  if (todos.length === 0 && files.length === 0) return null;
  const done = todos.filter((t) => t.status === "completed").length;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <ListTodo className="size-4" />
          Plan {todos.length > 0 && `${done}/${todos.length}`}
          {files.length > 0 && <span className="text-muted-foreground">· {files.length} files</span>}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[420px] overflow-y-auto sm:max-w-[420px]">
        <SheetHeader>
          <SheetTitle>Agent workspace</SheetTitle>
          <SheetDescription>The plan and notes this deep agent keeps for this conversation.</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 p-4">
          {todos.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Plan</h3>
              <ul className="space-y-2">
                {todos.map((todo, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    {todo.status === "completed" ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />
                    ) : todo.status === "in_progress" ? (
                      <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-blue-600" />
                    ) : (
                      <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className={todo.status === "completed" ? "text-muted-foreground line-through" : ""}>{todo.content}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {files.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Files</h3>
              <div className="space-y-2">
                {files.map(([path, value]) => (
                  <details key={path} className="rounded border">
                    <summary className="flex cursor-pointer items-center gap-2 p-2 font-mono text-xs">
                      <FileText className="size-4" />
                      {path}
                    </summary>
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t p-2 text-xs">{fileText(value)}</pre>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
