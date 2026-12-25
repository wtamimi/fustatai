"use client";

import { FormEvent, useState } from "react";
import { Globe, Hand, Loader2, Plus, SquareTerminal, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";
import { createMcpServer, updateMcpServer } from "@/studio/lib/api/mcp-servers";
import { type McpServer, type McpServerInput, SAVED } from "@/studio/lib/types/mcp-servers";
import { type Errors, validate } from "@/studio/lib/validate";
import { toolSchema } from "@/studio/lib/validations/tools";

type Pair = [string, string];

function Choice({ selected, disabled, onClick, icon, title, text }: { selected: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn("disabled:opacity-60 disabled:hover:border-border flex gap-3 rounded-lg border p-3 text-left text-sm outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-primary", selected && "border-primary bg-accent/50")}
    >
      {icon}<span><span className="block font-medium">{title}</span><span className="text-muted-foreground">{text}</span></span>
    </button>
  );
}

interface PairsProps {
  label: string;
  hint: string;
  names: [string, string];
  value: Pair[];
  onChange: (value: Pair[]) => void;
  /** The names that have a saved value, which the service keeps to itself. */
  saved: string[];
  error?: string;
}

function Pairs({ label, hint, names, value, onChange, saved, error }: PairsProps) {
  const set = (index: number, pair: Pair) => onChange(value.map((p, i) => (i === index ? pair : p)));
  return (
    <section aria-label={label} className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{label}</h3>
        <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => onChange([...value, ["", ""]])}><Plus /> Add</Button>
      </div>
      {value.length === 0 && <p className="text-sm text-muted-foreground">{hint}</p>}
      {!error && value.some(([key, text]) => !text && saved.includes(key)) && <p className="text-sm text-muted-foreground">Leave a value empty to keep the saved one.</p>}
      {value.map(([key, text], i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label={`${label} ${i + 1} name`} placeholder={names[0]} value={key} onChange={(e) => set(i, [e.target.value, text])} className="w-2/5" />
          <Input aria-label={`${label} ${i + 1} value`} placeholder={saved.includes(key) ? "Saved" : names[1]} value={text} onChange={(e) => set(i, [key, e.target.value])} autoComplete="off" />
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${key || "row"}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><X /></Button>
        </div>
      ))}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  );
}

const toPairs = (values?: Record<string, string>): Pair[] => Object.entries(values ?? {}).map(([key, value]) => [key, value === SAVED ? "" : value]);
/** An empty value stays the saved one, if there is one. */
const fromPairs = (pairs: Pair[], saved: string[]) => Object.fromEntries(pairs.filter(([key]) => key.trim()).map(([key, value]) => [key.trim(), value || (saved.includes(key.trim()) ? SAVED : "")]));
const toLines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
const DOTS = "The dots stand for a saved part that isn't shown. Leave them to keep it.";

interface ToolFormProps {
  tool?: McpServer;
  /** Whether this installation lets tools run a command on the server. */
  allowLocal: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** Connect a tool server (MCP): a program the service starts, or a web address. */
export function ToolForm({ tool, allowLocal, onClose, onSaved }: ToolFormProps) {
  const config = tool?.config_json ?? {};
  const [name, setName] = useState(tool?.name ?? "");
  const [description, setDescription] = useState(tool?.description ?? "");
  const [mode, setMode] = useState<McpServer["mode"]>(tool?.mode ?? "supervised");
  const [isLocal, setIsLocal] = useState(tool ? tool.transport === "stdio" : false);
  const [transport, setTransport] = useState(tool?.transport === "sse" ? "sse" : "streamable_http");
  const [command, setCommand] = useState(config.command ?? "");
  const [args, setArgs] = useState((config.args ?? []).join("\n"));
  const [env, setEnv] = useState<Pair[]>(toPairs(config.env));
  const [url, setUrl] = useState(config.url ?? "");
  const [headers, setHeaders] = useState<Pair[]>(toPairs(config.headers));
  const [prefix, setPrefix] = useState(tool?.tool_prefix ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Saved secrets only ever go where they were meant to go, so the service asks for them again.
  const argsMoved = toLines(args).join("\n") !== (config.args ?? []).join("\n");
  const moved = isLocal ? command.trim() !== config.command || argsMoved : url.trim() !== config.url;
  const saved = tool && !moved ? Object.keys((isLocal ? config.env : config.headers) ?? {}) : [];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const again = (values: Pair[], before?: Record<string, string>) => moved && values.some(([key, value]) => !value && before?.[key.trim()] === SAVED)
      ? `Enter the saved values again, because you changed ${isLocal ? "the command" : "the address"}.` : undefined;
    const retype = moved ? "Enter it in full, also where it shows dots." : undefined;
    const problems = Object.fromEntries(Object.entries({
      ...validate(toolSchema, { name, prefix, isLocal, command, url }),
      ...(isLocal
        ? { env: again(env, config.env), ...(args.includes(SAVED) && { args: retype }) }
        : { headers: again(headers, config.headers), ...(url.includes(SAVED) && { url: retype }) }),
    }).filter(([, message]) => message));
    setErrors(problems);
    if (Object.keys(problems).length) return;
    // Settings this form doesn't show, such as a working directory, are kept while the kind stays the same.
    const shown = ["command", "args", "env", "url", "headers"];
    const kept = tool && (tool.transport === "stdio") === isLocal ? Object.fromEntries(Object.entries(config).filter(([key]) => !shown.includes(key))) : {};
    const body: McpServerInput = {
      name: name.trim(), description: description.trim() || null, mode, tool_prefix: prefix.trim(),
      transport: isLocal ? "stdio" : transport as "streamable_http" | "sse",
      config_json: isLocal
        ? { ...kept, command: command.trim(), args: toLines(args), ...(env.length && { env: fromPairs(env, saved) }) }
        : { ...kept, url: url.trim(), ...(headers.length && { headers: fromPairs(headers, saved) }) },
    };
    setSaving(true);
    try {
      await (tool ? updateMcpServer(tool.id, body) : createMcpServer(body));
      toast.success(tool ? "Saved" : `${body.name} is connected`);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the tool"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tool ? `Edit ${tool.name}` : "Connect a tool"}</DialogTitle>
          <DialogDescription>{allowLocal ? "Any MCP server works: one the service starts itself, or one that runs at a web address." : "Any MCP server that runs at a web address works."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          {tool?.config_lost && <Alert variant="destructive"><AlertDescription>The settings below can&apos;t be read any more, because the key that encrypts them changed. Enter them again.</AlertDescription></Alert>}
          <Field label="Name" error={errors.name}>{(control) => <Input {...control} value={name} onChange={(e) => setName(e.target.value)} placeholder="Web Fetch" />}</Field>
          <Field label="Description" hint="What it is for, so you and your agents know when to use it.">{(control) => <Input {...control} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Reads web pages" />}</Field>
          <div role="radiogroup" aria-label="Before it runs" className="space-y-1.5">
            <p className="text-sm font-medium">Before it runs</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Choice selected={mode === "supervised"} onClick={() => setMode("supervised")} icon={<Hand />} title="Asks you first" text="You allow, change or skip each use in the chat" />
              <Choice selected={mode === "autonomous"} onClick={() => setMode("autonomous")} icon={<Zap />} title="Runs on its own" text="For tools that only read things you're fine with" />
            </div>
          </div>
          {isLocal && !allowLocal && (
            <Alert><AlertDescription>This tool runs a command on the server, which is turned off here, so agents can&apos;t use it. Give it a web address instead, or delete it.</AlertDescription></Alert>
          )}
          <div role="radiogroup" aria-label="Where it runs" className="space-y-1.5">
            <p className="text-sm font-medium">Where it runs</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Choice selected={!isLocal} onClick={() => setIsLocal(false)} icon={<Globe />} title="At a web address" text="Someone hosts it, or you do" />
              <Choice
                selected={isLocal}
                disabled={!allowLocal}
                onClick={() => setIsLocal(true)}
                icon={<SquareTerminal />}
                title="Beside the service"
                text={allowLocal ? "A command starts it, like npx or uvx" : "Turned off here. Whoever runs FustatAI can allow it."}
              />
            </div>
          </div>
          {isLocal ? (
            <>
              <Field label="Command" error={errors.command}>{(control) => <Input {...control} value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npx" className="font-mono" />}</Field>
              <Field label="Arguments" error={errors.args} hint={args.includes(SAVED) ? `One on each line. ${DOTS}` : "One on each line."}>{(control) => <Textarea {...control} value={args} onChange={(e) => setArgs(e.target.value)} placeholder={"-y\n@modelcontextprotocol/server-filesystem\n/data/reports"} className="min-h-24 font-mono text-sm" />}</Field>
              <Pairs label="Environment variables" hint="Keys or settings the command needs." names={["API_KEY", "Value"]} value={env} onChange={setEnv} saved={saved} error={errors.env} />
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_12rem]">
                <Field label="Address" error={errors.url} hint={url.includes(SAVED) ? DOTS : undefined}>{(control) => <Input {...control} type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://tools.example.com/mcp" />}</Field>
                <Field label="Connection">
                  {(control) => (
                    <Select value={transport} onValueChange={setTransport}>
                      <SelectTrigger className="w-full" {...control}><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="streamable_http">Streamable HTTP</SelectItem><SelectItem value="sse">SSE (older)</SelectItem></SelectContent>
                    </Select>
                  )}
                </Field>
              </div>
              <Pairs label="Headers" hint="Such as an Authorization header, if it needs one." names={["Authorization", "Bearer …"]} value={headers} onChange={setHeaders} saved={saved} error={errors.headers} />
            </>
          )}
          <Field label="Prefix (optional)" error={errors.prefix} hint={prefix.trim() ? `An action such as read_file is called ${prefix.trim()}_read_file.` : "Only needed when two tools of an agent have an action with the same name."}>
            {(control) => <Input {...control} value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="files" className="font-mono" />}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} {tool ? "Save" : "Connect"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
