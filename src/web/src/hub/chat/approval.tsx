"use client";

import { useId, useState } from "react";
import { Hand } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/shared/ui/item";
import { Label } from "@/shared/ui/label";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { ApprovalRequest, readable } from "./transcript";

/** What the service expects back, one per request. */
export type HumanResponse =
  | { type: "accept" | "ignore"; args: null }
  | { type: "response"; args: string }
  | { type: "edit"; args: { action: string; args: Record<string, unknown> } };

type Fields = Record<string, string | boolean>;

function toFields(args: Record<string, unknown>): Fields {
  return Object.fromEntries(Object.entries(args).map(([key, value]) =>
    [key, typeof value === "string" || typeof value === "boolean" ? value : JSON.stringify(value, null, 2)]));
}

/** Reads the edited fields back as the types they had. Returns the names of fields that don't fit. */
export function fromFields(original: Record<string, unknown>, fields: Fields): { args: Record<string, unknown>; wrong: string[] } {
  const args: Record<string, unknown> = {};
  const wrong: string[] = [];
  for (const [key, before] of Object.entries(original)) {
    const value = fields[key];
    if (typeof before === "string" || typeof before === "boolean") {
      args[key] = value;
      continue;
    }
    try {
      const parsed = JSON.parse(String(value));
      if (before !== null && (typeof parsed !== typeof before || Array.isArray(parsed) !== Array.isArray(before))) throw new Error("type");
      args[key] = parsed;
    } catch {
      wrong.push(key);
    }
  }
  return { args, wrong };
}

function Arguments({ args }: { args: Record<string, unknown> }) {
  const entries = Object.entries(args);
  if (!entries.length) return <p className="text-sm text-muted-foreground">It sends nothing along.</p>;
  return (
    <dl className="max-h-72 divide-y divide-warning-border/60 overflow-y-auto rounded-lg border border-warning-border bg-card text-sm">
      {entries.map(([key, value]) => (
        <div key={key} className="grid grid-cols-1 gap-x-4 gap-y-0.5 px-3 py-2 sm:grid-cols-[8rem_1fr]">
          <dt className="text-muted-foreground">{readable(key)}</dt>
          <dd dir="auto" className="min-w-0 whitespace-pre-wrap wrap-anywhere">{typeof value === "string" ? value : JSON.stringify(value, null, 2)}</dd>
        </div>
      ))}
    </dl>
  );
}

interface ApprovalProps {
  request: ApprovalRequest;
  /** The agent you chat with, when another agent of the team asks. */
  chattingWith?: string;
  disabled: boolean;
  onDecide: (response: HumanResponse) => void;
}

/** One question per waiting tool call: allow, edit the request, reply instead, or skip. Nothing runs before the answer. */
export function Approval({ request, chattingWith, disabled, onDecide }: ApprovalProps) {
  const id = useId();
  const [mode, setMode] = useState<"ask" | "edit" | "reply">("ask");
  const [fields, setFields] = useState<Fields>(() => toFields(request.args));
  const [wrong, setWrong] = useState<string[]>([]);
  const [reply, setReply] = useState("");
  const tool = readable(request.action).toLowerCase();
  const who = request.agent && request.agent !== chattingWith ? request.agent : null;

  const sendEdit = () => {
    const edited = fromFields(request.args, fields);
    setWrong(edited.wrong);
    if (!edited.wrong.length) onDecide({ type: "edit", args: { action: request.action, args: edited.args } });
  };

  return (
    <Item
      role="group"
      aria-labelledby={`${id}-title`}
      data-testid="approval"
      variant="outline"
      className="flex-col items-stretch gap-3.5 rounded-xl border-warning-border bg-warning-soft"
    >
      <div className="flex gap-3">
        <ItemMedia className="self-start pt-0.5 text-warning [&_svg]:size-5"><Hand /></ItemMedia>
        <ItemContent>
          <ItemTitle id={`${id}-title`} className="text-base">
            {who ? `Can ${who} use ${tool}?` : `Can I use ${tool}?`}
          </ItemTitle>
          <ItemDescription className="text-foreground/75">Nothing runs until you answer.</ItemDescription>
        </ItemContent>
      </div>

      {mode === "edit" ? (
        <div className="space-y-3">
          {Object.entries(request.args).map(([key, before]) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`${id}-${key}`}>{readable(key)}</Label>
              {typeof before === "boolean" ? (
                <Switch id={`${id}-${key}`} checked={Boolean(fields[key])} onCheckedChange={(checked) => setFields({ ...fields, [key]: checked })} className="block" />
              ) : typeof before === "number" ? (
                <Input id={`${id}-${key}`} inputMode="decimal" value={String(fields[key])} aria-invalid={wrong.includes(key)} onChange={(e) => setFields({ ...fields, [key]: e.target.value })} className="bg-card" />
              ) : (
                <Textarea
                  id={`${id}-${key}`}
                  value={String(fields[key])}
                  aria-invalid={wrong.includes(key)}
                  onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
                  className={`max-h-60 min-h-10 bg-card ${typeof before === "string" ? "" : "font-mono"}`}
                />
              )}
              {wrong.includes(key) && <p className="text-xs text-destructive">Keep the same kind of value as before.</p>}
            </div>
          ))}
        </div>
      ) : (
        <Arguments args={request.args} />
      )}

      {mode === "reply" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-reply`}>Your reply</Label>
          <Textarea id={`${id}-reply`} autoFocus value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Tell the agent what to do instead" className="bg-card" />
        </div>
      )}

      <ItemActions className="grid grid-cols-2 sm:flex">
        {mode === "ask" && (
          <>
            {request.allow.accept && <Button disabled={disabled} onClick={() => onDecide({ type: "accept", args: null })}>Allow</Button>}
            {request.allow.edit && Object.keys(request.args).length > 0 && <Button variant="outline" disabled={disabled} onClick={() => setMode("edit")}>Edit request</Button>}
            {request.allow.respond && <Button variant="outline" disabled={disabled} onClick={() => setMode("reply")}>Reply instead</Button>}
            {request.allow.ignore && <Button variant="ghost" disabled={disabled} onClick={() => onDecide({ type: "ignore", args: null })} className="hover:bg-card sm:ml-auto">Skip</Button>}
          </>
        )}
        {mode === "edit" && <Button disabled={disabled} onClick={sendEdit}>Run edited request</Button>}
        {mode === "reply" && <Button disabled={disabled || !reply.trim()} onClick={() => onDecide({ type: "response", args: reply.trim() })}>Send reply</Button>}
        {mode !== "ask" && <Button variant="ghost" disabled={disabled} onClick={() => { setMode("ask"); setFields(toFields(request.args)); setWrong([]); }} className="hover:bg-card">Cancel</Button>}
      </ItemActions>
    </Item>
  );
}
