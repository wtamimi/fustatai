/** Turns the conversation's messages into what the chat shows. No React here. */
import type { Message, ToolMessage } from "@langchain/langgraph-sdk";
import { v4 as uuidv4 } from "uuid";

export interface Decision {
  decision: "accept" | "edit" | "response" | "ignore";
  /** For an edit: what really ran. */
  args?: Record<string, unknown>;
}

export interface Step {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: string;
  /** "answered": you decided, and it goes on once the other requests are answered too. */
  state: "running" | "waiting" | "answered" | "done" | "error" | "stopped";
  /** Who a hand-over went to, by the name the user gave it. */
  agent?: string;
  decision?: Decision;
  documents: string[];
  /** The knowledge base it searched, when the result says so. */
  searched?: string;
}

/** A passage that a search returned. */
export interface Source {
  knowledge_base: string;
  document_id: string;
  document: string;
  kind: "pdf" | "docx" | "md" | "txt" | "web";
  /** Of a web page. */
  url?: string | null;
  read_at?: string | null;
  page?: number | null;
  text: string;
}

export type Block =
  | { type: "human"; key: string; message: Message }
  | { type: "answer"; key: string; message: Message; text: string; sources?: Source[] }
  | { type: "steps"; key: string; steps: Step[] };

/** Results we send for calls that never got one; the chat shows those calls as stopped. */
export const STOPPED_ID_PREFIX = "do-not-render-";
const STOPPED_TEXT = "This tool call was stopped before it returned a result. Treat it as not done.";

export function contentText(content: Message["content"] | unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => (part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : "")).filter(Boolean).join("\n");
}

function resultText(content: unknown): string {
  const text = contentText(content);
  return text || (typeof content === "string" ? "" : JSON.stringify(content, null, 2));
}

function toolCalls(message: Message) {
  return message.type === "ai" ? (message.tool_calls ?? []) : [];
}

interface DocumentVersion {
  path: string;
  content: string;
}

function artifactOf(message: Message): { documents?: DocumentVersion[]; sources?: Source[]; agent?: string } & Partial<Decision> {
  const artifact = message.type === "tool" ? (message as ToolMessage).artifact : null;
  return artifact && typeof artifact === "object" ? artifact : {};
}

/** Tool results a model needs before it accepts a new message, for calls that never finished. */
export function closeOpenCalls(messages: Message[]): Message[] {
  const answered = new Set(messages.filter((m) => m.type === "tool").map((m) => (m as ToolMessage).tool_call_id));
  return messages.flatMap(toolCalls).filter((call) => call.id && !answered.has(call.id)).map((call) => ({
    type: "tool" as const, id: `${STOPPED_ID_PREFIX}${uuidv4()}`, tool_call_id: call.id!, name: call.name, content: STOPPED_TEXT,
  }));
}

/** In a graph an agent goes by the end of its id, so that any name works: ask_agent_9f2c41d07a3b. */
const AGENT_KEY = /^agent_[0-9a-f]{12}$/;
/** Chats from before that used the name: "Meeting Scribe" was ask_meeting_scribe. */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function handoverTo(call: { name: string; args?: Record<string, unknown> }) {
  if (call.name.startsWith("ask_")) return call.name.slice(4);
  return call.name === "task" ? str(call.args?.subagent_type) : null;
}

/** The name of the agent a call hands work to, null when it is another call. */
function agentOf(call: { name: string; args?: Record<string, unknown> }, members: Context["members"], kept?: string) {
  const to = handoverTo(call);
  if (!to) return null;
  const member = AGENT_KEY.test(to) ? members.find((m) => `agent_${m.id.replaceAll("-", "").slice(-12)}` === to) : members.find((m) => plain(m.name) === plain(to));
  // An agent that has left the team since then.
  return kept ?? member?.name ?? (AGENT_KEY.test(to) ? "an agent" : readable(to));
}

function waitsOn(call: { name: string; args?: Record<string, unknown> }, request: ApprovalRequest, members: Context["members"]) {
  const agent = agentOf(call, members);
  return agent ? agent === request.agent : call.name === request.action && JSON.stringify(call.args ?? {}) === JSON.stringify(request.args);
}

interface Context {
  isLoading: boolean;
  waiting: ApprovalRequest[];
  /** The agents it can hand work to. */
  members: { id: string; name: string }[];
}

export function buildBlocks(messages: Message[], { isLoading, waiting, members }: Context): Block[] {
  const results = new Map(messages.filter((m) => m.type === "tool").map((m) => [(m as ToolMessage).tool_call_id, m as ToolMessage]));
  const blocks: Block[] = [];
  const open = messages.flatMap(toolCalls).filter((call) => !results.has(call.id ?? ""));
  const allPlaced = waiting.every((request) => open.some((call) => waitsOn(call, request, members)));
  const openState = (call: (typeof open)[number]): Step["state"] => {
    if (!waiting.length) return isLoading ? "running" : "stopped";
    return allPlaced && !waiting.some((request) => waitsOn(call, request, members)) ? "answered" : "waiting";
  };
  // What the searches of one turn returned goes under the answer that ends it.
  let sources: Source[] = [];
  const endTurn = () => {
    const last = blocks[blocks.length - 1];
    if (last?.type === "answer" && sources.length) last.sources = sources;
    sources = [];
  };
  messages.forEach((message, index) => {
    const key = message.id ?? `${message.type}-${index}`;
    if (message.type === "human") {
      endTurn();
      blocks.push({ type: "human", key, message });
    }
    if (message.type === "tool") sources = [...sources, ...(artifactOf(message).sources ?? [])];
    if (message.type !== "ai") return;
    const text = contentText(message.content);
    if (text.trim()) blocks.push({ type: "answer", key, message, text });
    const steps = toolCalls(message).map((call, i): Step => {
      const result = call.id ? results.get(call.id) : undefined;
      const artifact = result ? artifactOf(result) : {};
      const stopped = result?.id?.startsWith(STOPPED_ID_PREFIX);
      return {
        id: call.id ?? `${key}-${i}`, name: call.name, args: call.args ?? {},
        result: result && !stopped ? resultText(result.content) : undefined,
        state: stopped ? "stopped" : result ? (result.status === "error" ? "error" : "done") : openState(call),
        agent: agentOf(call, members, artifact.agent) ?? undefined,
        decision: artifact.decision ? { decision: artifact.decision, args: artifact.args } : undefined,
        documents: (artifact.documents ?? []).map((d) => d.path),
        searched: [...new Set(artifact.sources?.map((s) => s.knowledge_base))].join(" and ") || undefined,
      };
    });
    if (!steps.length) return;
    const last = blocks[blocks.length - 1];
    if (last?.type === "steps") last.steps.push(...steps);
    else blocks.push({ type: "steps", key: `${key}-steps`, steps });
  });
  endTurn();
  return blocks;
}

export interface SourceDocument {
  id: string;
  name: string;
  knowledge: string;
  url: string | null;
  readAt: string | null;
  pages: number[];
  passages: Source[];
}

/** The passages by document, each one once, in the order the searches returned them. */
export function groupSources(sources: Source[]): SourceDocument[] {
  const documents = new Map<string, SourceDocument>();
  for (const source of sources) {
    const doc = documents.get(source.document_id) ?? {
      id: source.document_id, name: source.document, knowledge: source.knowledge_base, readAt: source.read_at ?? null, pages: [], passages: [],
      url: /^https?:\/\//i.test(source.url ?? "") ? source.url! : null,
    };
    if (doc.passages.some((p) => p.text === source.text && p.page === source.page)) continue;
    doc.passages.push(source);
    if (source.page && !doc.pages.includes(source.page)) doc.pages = [...doc.pages, source.page].sort((a, b) => a - b);
    documents.set(doc.id, doc);
  }
  return [...documents.values()];
}

export interface ChatDocument {
  path: string;
  /** Oldest first. */
  versions: string[];
  /** Written for the user with the document tool, not a deep agent's own file. */
  written: boolean;
}

function fileText(value: unknown): string {
  const content = value && typeof value === "object" && "content" in value ? (value as { content: unknown }).content : value;
  return Array.isArray(content) ? content.join("\n") : String(content ?? "");
}

/** Documents agents wrote with their tool, and the files a deep agent keeps in its state. */
export function collectDocuments(messages: Message[], files: Record<string, unknown> | undefined): ChatDocument[] {
  const documents = new Map<string, string[]>();
  for (const message of messages) {
    for (const { path, content } of artifactOf(message).documents ?? []) {
      const versions = documents.get(path) ?? [];
      if (versions[versions.length - 1] !== content) versions.push(content);
      documents.set(path, versions);
    }
  }
  for (const [path, value] of Object.entries(files ?? {})) {
    if (value != null) documents.set(path.replace(/^\//, ""), [fileText(value)]);
  }
  const own = new Set(Object.keys(files ?? {}).map((path) => path.replace(/^\//, "")));
  return [...documents].map(([path, versions]) => ({ path, versions, written: !own.has(path) }));
}

export function readable(name: string) {
  const text = name.replace(/[_-]+/g, " ").trim();
  return (text.charAt(0).toUpperCase() + text.slice(1)).replace(/\b(url|id|api|sql|csv|pdf)\b/gi, (word) => word.toUpperCase());
}

const str = (value: unknown) => (typeof value === "string" ? value : "");
const firstLine = (value: unknown) => str(value).split("\n")[0].trim();

/** One line per tool call, in words: what the agent does or did. */
export function describeStep({ name, args, state, agent, decision, searched }: Pick<Step, "name" | "args" | "state" | "agent" | "decision" | "searched">): { kind: "plan" | "skill" | "file" | "look" | "search" | "agent" | "document" | "tool"; title: string; detail?: string } {
  const open = state !== "done" && state !== "error";
  const say = (doing: string, done: string) => (open ? doing : done);
  const path = str(args.file_path ?? args.path).replace(/^\//, "");
  const skill = /^skills\/([^/]+)\/(.+)$/.exec(path);

  switch (name) {
    case "write_todos": {
      const todos = (Array.isArray(args.todos) ? args.todos : []) as { status?: string }[];
      const count = todos.length;
      const done = todos.filter((todo) => todo?.status === "completed").length;
      if (done) return { kind: "plan", title: say("Updating the plan", "Updated the plan"), detail: `${done} of ${count} done` };
      return { kind: "plan", title: say("Planning", `Set a plan with ${count} ${count === 1 ? "step" : "steps"}`) };
    }
    case "read_file":
      if (skill) return { kind: "skill", title: skill[2] === "SKILL.md" ? say(`Reading the ${skill[1]} skill`, `Read the ${skill[1]} skill`) : say(`Reading ${skill[2]} from ${skill[1]}`, `Read ${skill[2]} from ${skill[1]}`) };
      return { kind: "file", title: say(`Reading ${path}`, `Read ${path}`) };
    case "write_file":
      return { kind: "file", title: say(`Writing ${path}`, `Saved ${path}`) };
    case "edit_file":
      return { kind: "file", title: say(`Editing ${path}`, `Edited ${path}`) };
    case "ls": case "glob": case "grep":
      return { kind: "look", title: say("Looking through its files", "Looked through its files") };
    case "search_knowledge": {
      const where = searched ?? (str(args.knowledge_base) || "its knowledge");
      return { kind: "search", title: say(`Searching ${where}`, `Searched ${where}`), detail: firstLine(args.question) };
    }
    case "write_document":
      return { kind: "document", title: say(`Writing ${str(args.filename) || "a document"}`, `Wrote ${str(args.filename)}`) };
    case "task": {
      const helper = agent ?? (readable(str(args.subagent_type)) || "a helper");
      return { kind: "agent", title: say(`Asking ${helper}`, `Asked ${helper}`), detail: firstLine(args.description) };
    }
  }
  if (name.startsWith("ask_")) {
    const who = agent ?? readable(name.slice(4));
    return { kind: "agent", title: say(`Asking ${who}`, `Asked ${who}`), detail: firstLine(args.task) };
  }
  const didNotRun = decision?.decision === "response" || decision?.decision === "ignore";
  const detail = Object.values(args).find((v) => typeof v === "string" || typeof v === "number");
  return { kind: "tool", title: didNotRun ? `Didn't use ${readable(name)}` : say(`Using ${readable(name)}`, `Used ${readable(name)}`), detail: detail === undefined ? undefined : firstLine(String(detail)) };
}

/** A pending request for approval, in the Agent Inbox shape the service sends. */
export interface ApprovalRequest {
  id?: string;
  action: string;
  args: Record<string, unknown>;
  agent?: string | null;
  allow: { accept: boolean; edit: boolean; respond: boolean; ignore: boolean };
}

export function parseRequest(interrupt: { id?: string; value?: unknown }): ApprovalRequest | null {
  const value = Array.isArray(interrupt.value) ? interrupt.value[0] : interrupt.value;
  const request = value as { action_request?: { action?: unknown; args?: unknown }; config?: Record<string, unknown>; agent?: unknown } | undefined;
  if (typeof request?.action_request?.action !== "string") return null;
  const config = request.config ?? {};
  return {
    id: interrupt.id,
    action: request.action_request.action,
    args: (request.action_request.args ?? {}) as Record<string, unknown>,
    agent: str(request.agent) || null,
    allow: {
      accept: config.allow_accept !== false, edit: config.allow_edit !== false,
      respond: config.allow_respond !== false, ignore: config.allow_ignore !== false,
    },
  };
}

/** "Wants to use fetch: https://…", for the list on Home. */
export function describeRequest(request: ApprovalRequest) {
  const { detail } = describeStep({ name: request.action, args: request.args, state: "waiting" });
  return `Wants to use ${readable(request.action).toLowerCase()}${detail ? `: ${detail}` : ""}`;
}
