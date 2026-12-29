"use client";

import { Bot, BookOpenCheck, FileText, FolderSearch, Hand, LibraryBig, ListTodo, type LucideIcon, Wrench } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import {
  Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle,
} from "@/shared/ui/trace";
import { Markdown } from "./markdown";
import { Decision, describeStep, Step } from "./transcript";

const ICONS: Record<ReturnType<typeof describeStep>["kind"], LucideIcon> = {
  plan: ListTodo, skill: BookOpenCheck, file: FileText, look: FolderSearch, search: LibraryBig, agent: Bot, document: FileText, tool: Wrench,
};
const DECIDED: Record<Decision["decision"], string> = { accept: "You allowed it", edit: "You edited it", response: "You replied instead", ignore: "You skipped it" };

function Json({ title, value }: { title: string; value: unknown }) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  if (!text || text === "{}") return null;
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-muted-foreground">{title}</p>
      <pre dir="auto" className="max-h-64 overflow-auto rounded-md border bg-muted/60 p-2.5 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{text}</pre>
    </div>
  );
}

function StepLine({ step, onOpenDocument }: { step: Step; onOpenDocument: (path: string) => void }) {
  const { kind, title, detail } = describeStep({ ...step, args: step.decision?.args ?? step.args });
  const Icon = step.state === "waiting" ? Hand : ICONS[kind];
  const status = step.state === "running" ? "running" : step.state === "error" ? "error" : step.state === "done" ? undefined : "pending";
  const said = step.state === "waiting" ? "Waiting for you" : step.state === "answered" ? "Answered, goes on after the other requests" : step.state === "stopped" ? "Stopped" : step.state === "error" ? "Failed" : step.decision && DECIDED[step.decision.decision];
  const written = (step.name === "write_file" || step.name === "edit_file") && step.state === "done" ? [String(step.args.file_path ?? "").replace(/^\//, "")] : step.documents;
  return (
    <div className="min-w-0">
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon className={step.state === "waiting" ? "!text-warning" : undefined}><Icon /></TraceIcon>
            <TraceTitle>
              {title}
              {detail && <span className="text-muted-foreground">: {detail}</span>}
            </TraceTitle>
            {said && <TraceDescription>{said}</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2.5">
          <Json title={step.decision?.decision === "edit" ? "What the agent asked for" : kind === "agent" ? "What it was asked" : "Sent"} value={kind === "agent" ? (step.args.task ?? step.args.description ?? step.args) : step.args} />
          {step.decision?.decision === "edit" && <Json title="What ran, after your edit" value={step.decision.args} />}
          {step.result !== undefined && (kind === "agent" ? (
            <div>
              <p className="mb-1 text-xs text-muted-foreground">What it answered</p>
              <div className="max-h-96 overflow-auto rounded-md border bg-card px-4 py-3"><Markdown>{step.result}</Markdown></div>
            </div>
          ) : <Json title="Result" value={step.result || "(empty)"} />)}
        </TraceCollapsibleContent>
      </TraceCollapsible>
      {written.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1 pb-1.5 pl-6.5">
          {written.map((path) => (
            <Badge key={path} asChild variant="outline" className="h-7 gap-1.5 bg-card px-2.5 text-sm font-normal">
              <button type="button" onClick={() => onOpenDocument(path)}>
                <FileText className="size-3.5! text-primary" />
                Open {path}
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

/** What the agent did between its answers: one line per tool call, details on click. */
export function Steps({ steps, onOpenDocument }: { steps: Step[]; onOpenDocument: (path: string) => void }) {
  return (
    <Trace className="border-l-2 pl-4" aria-label="Steps">
      {steps.map((step) => <StepLine key={step.id} step={step} onOpenDocument={onOpenDocument} />)}
    </Trace>
  );
}
