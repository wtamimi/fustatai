"use client";

import { CheckCircle2, Circle, CircleDot, FileText, Hand } from "lucide-react";
import type { Assistant } from "@/shared/data/assistants";
import { AgentTile } from "@/shared/brand/tiles";
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/shared/ui/item";
import type { TodoItem } from "./stream";
import type { ChatDocument } from "./transcript";

export function Plan({ todos, isWaiting }: { todos: TodoItem[]; isWaiting: boolean }) {
  const done = todos.filter((t) => t.status === "completed").length;
  return (
    <section aria-label="Plan">
      <div className="flex items-baseline justify-between">
        <h2 className="font-medium">Plan</h2>
        <span className="text-xs text-muted-foreground">{done} of {todos.length} done</span>
      </div>
      <div role="progressbar" aria-label="Plan progress" aria-valuenow={done} aria-valuemin={0} aria-valuemax={todos.length} className="mt-2 mb-3 h-1.5 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / todos.length) * 100}%` }} />
      </div>
      <ol className="space-y-2.5">
        {todos.map((todo, i) => {
          const active = todo.status === "in_progress";
          const Icon = todo.status === "completed" ? CheckCircle2 : active ? (isWaiting ? Hand : CircleDot) : Circle;
          return (
            <li key={i} className={`flex gap-2.5 text-sm ${todo.status === "completed" ? "text-muted-foreground" : active ? "font-medium" : ""}`}>
              <Icon className={`mt-0.5 size-4 shrink-0 ${todo.status === "completed" ? "text-success" : active ? (isWaiting ? "text-warning" : "text-primary") : "text-muted-foreground"}`} />
              <span>{todo.content}{active && isWaiting && ", waiting for you"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

interface SidePanelProps {
  todos: TodoItem[];
  documents: ChatDocument[];
  members: Assistant["members"];
  isWaiting: boolean;
  onOpenDocument: (path: string) => void;
}

/** Beside the chat: the plan, the documents so far and who helps. */
export function SidePanel({ todos, documents, members, isWaiting, onOpenDocument }: SidePanelProps) {
  return (
    <div className="space-y-7 p-5">
      {todos.length > 0 && <Plan todos={todos} isWaiting={isWaiting} />}
      {documents.length > 0 && (
        <section aria-label="Documents">
          <h2 className="mb-2 font-medium">Documents</h2>
          <div className="space-y-2">
            {documents.map((doc) => (
              <Item key={doc.path} asChild variant="outline" size="sm" className="w-full text-left hover:border-ring">
                <button type="button" onClick={() => onOpenDocument(doc.path)}>
                  <ItemMedia className="text-primary [&_svg]:size-4"><FileText /></ItemMedia>
                  <ItemContent><ItemTitle className="block truncate font-normal">{doc.path}</ItemTitle></ItemContent>
                  {doc.versions.length > 1 && <span className="text-xs text-muted-foreground">{doc.versions.length} versions</span>}
                </button>
              </Item>
            ))}
          </div>
        </section>
      )}
      {members.length > 0 && (
        <section aria-label="Working with">
          <h2 className="mb-2.5 font-medium">Working with</h2>
          <ul className="space-y-2.5">
            {members.map((member) => (
              <li key={member.id} className="flex items-center gap-2.5 text-sm"><AgentTile icon={member.icon} className="size-7" />{member.name}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
