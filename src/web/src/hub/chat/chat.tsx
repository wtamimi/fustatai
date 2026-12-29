"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Message } from "@langchain/langgraph-sdk";
import { ArrowDown, CircleAlert, History as HistoryIcon, ListTodo, SquarePen, X } from "lucide-react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";
import { v4 as uuidv4 } from "uuid";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { Assistant, AssistantTile, kindLabel } from "@/shared/data/assistants";
import { HeaderTitle, PageHeader } from "@/shared/layout/app-header";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/ui/sheet";
import { Approval, HumanResponse } from "./approval";
import { Composer } from "./composer";
import { DocumentView } from "./document-view";
import { takeFirstMessage } from "./first-message";
import { History } from "./history";
import { Answer, HumanMessage, Thinking } from "./messages";
import { SidePanel } from "./side-panel";
import { Steps } from "./steps";
import { STREAM_MODE, useChat } from "./stream";
import { buildBlocks, closeOpenCalls, collectDocuments, parseRequest } from "./transcript";

/** What went wrong, in the service's own words when it gave any. */
function reasonOf(error: unknown): string {
  const text = (error as { text?: unknown }).text; // the body of an answer that wasn't a stream
  if (typeof text === "string") {
    try {
      const { detail } = JSON.parse(text);
      if (typeof detail === "string") return detail;
    } catch {}
  }
  return String((error as { message?: unknown }).message ?? "");
}

function ScrollToEnd() {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) return null;
  return (
    <Button variant="outline" size="sm" onClick={() => scrollToBottom()} className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-background shadow-md">
      <ArrowDown /> Newest
    </Button>
  );
}

function SideSheet({ open, onClose, title, side = "right", wide, children }: {
  open: boolean; onClose: () => void; title: string; side?: "left" | "right"; wide?: boolean; children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent side={side} className={cn("gap-0 overflow-y-auto", wide && "w-full overflow-hidden sm:max-w-2xl [&>button:last-child]:hidden")}>
        <SheetHeader className={wide ? "sr-only" : "border-b"}>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">Part of this chat</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}

interface ChatProps {
  assistant?: Assistant;
  /** The smaller chat beside an agent's settings: no page header, side panels open as sheets. */
  compact?: boolean;
  disabledReason?: string;
}

export function Chat({ assistant, compact = false, disabledReason }: ChatProps) {
  const { stream, assistantId, threadId, openThread } = useChat();
  const isLarge = useMediaQuery("(min-width: 1024px)");
  const beside = isLarge && !compact;
  const { messages, isLoading, interrupts } = stream;
  const waiting = isLoading ? [] : interrupts.filter((i) => i.value !== undefined);
  const isWaiting = waiting.length > 0;
  const requests = waiting.map((interrupt) => parseRequest(interrupt));
  const requestIds = requests.map((r) => r?.id).join();
  const todos = stream.values?.todos ?? [];
  const files = stream.values?.files;

  const blocks = useMemo(() => buildBlocks(messages, {
    isLoading, waiting: requests.filter((r) => r !== null), members: assistant?.members ?? [],
  // requests are new objects on every render; their ids say whether they changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [messages, isLoading, assistant, requestIds]);
  const documents = useMemo(() => collectDocuments(messages, files), [messages, files]);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [sheet, setSheet] = useState<"panel" | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hideError, setHideError] = useState<unknown>(null);
  const openDocument = documents.find((d) => d.path === openPath);

  const name = assistant?.name ?? "Chat";
  const started = !!threadId || messages.length > 0;
  const members = started ? (assistant?.members ?? []) : [];
  const hasPanel = todos.length > 0 || documents.length > 0 || members.length > 0;
  const summary = [
    todos.length > 0 && `Plan ${todos.filter((t) => t.status === "completed").length}/${todos.length}`,
    documents.length > 0 && `${documents.length} ${documents.length === 1 ? "document" : "documents"}`,
  ].filter(Boolean).join(" · ") || "Details";

  // Open a document as soon as an agent writes it, but not when an old chat is opened.
  const written = useRef(new Map<string, number>());
  useEffect(() => {
    for (const doc of documents) {
      if (doc.written && doc.versions.length > (written.current.get(doc.path) ?? 0) && isLoading && beside) setOpenPath(doc.path);
      written.current.set(doc.path, doc.versions.length);
    }
  }, [documents, isLoading, beside]);

  const send = (content: Message["content"]) => {
    const message = { id: uuidv4(), type: "human", content } as Message;
    const added = [...closeOpenCalls(messages), message];
    stream.submit({ messages: added }, {
      streamMode: STREAM_MODE,
      optimisticValues: (previous) => ({ ...previous, messages: [...(previous.messages ?? []), ...added] }),
    });
  };

  // A message written on Home before this chat was open.
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const first = takeFirstMessage(assistantId);
    if (first) sendRef.current(first);
  }, [assistantId]);

  const decide = (id: string | undefined, response: HumanResponse) => {
    // By id, so that one answer never settles another request that waits beside it.
    stream.submit(undefined, { command: { resume: id ? { [id]: [response] } : [response] }, streamMode: STREAM_MODE });
  };

  const newChat = () => {
    openThread(null);
    setOpenPath(null);
    written.current.clear();
  };

  const lastBlock = blocks[blocks.length - 1];
  const thinking = isLoading && (!lastBlock || lastBlock.type === "human" || (lastBlock.type === "steps" && lastBlock.steps.every((s) => s.state !== "running")));
  const error = stream.error && stream.error !== hideError ? stream.error : null;
  const lastAnswer = blocks.findLast((b) => b.type === "answer");

  const historyButton = (
    <Button variant="ghost" size="icon" aria-label={historyOpen ? "Hide earlier chats" : "Show earlier chats"} title="Earlier chats" aria-pressed={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>
      <HistoryIcon />
    </Button>
  );
  const panelButton = started && hasPanel && (
    <Button variant="outline" size="sm" aria-label={summary} onClick={() => (beside ? (setOpenPath(null), setPanelOpen(openPath ? true : !panelOpen)) : setSheet("panel"))}>
      <ListTodo /> <span className={compact ? undefined : "max-md:hidden"}>{summary}</span>
    </Button>
  );
  const panel = <SidePanel todos={todos} documents={documents} members={members} isWaiting={isWaiting} onOpenDocument={(path) => { setSheet(null); setOpenPath(path); }} />;

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      {!compact && (
        <PageHeader
          actions={
            <>
              {panelButton}
              {historyButton}
              <Button variant="outline" onClick={newChat} aria-label="New chat"><SquarePen /> <span className="max-md:hidden">New chat</span></Button>
            </>
          }
        >
          {assistant && <AssistantTile assistant={assistant} className="size-9" />}
          <HeaderTitle>{name}</HeaderTitle>
          {assistant && <Badge variant="secondary" className={cn("max-lg:hidden", assistant.kind !== "standard" && "bg-skill-soft text-skill")}>{kindLabel(assistant)}</Badge>}
        </PageHeader>
      )}

      {beside && historyOpen && (
        <aside aria-label="Earlier chats" className="w-64 shrink-0 overflow-y-auto border-r">
          <h2 className="px-5 pt-4 pb-1 text-sm font-medium">Earlier chats</h2>
          <History onPick={() => setOpenPath(null)} />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {compact && started && (
          <div className="flex items-center justify-end gap-2 border-b px-3 py-1.5">
            {panelButton}
            <Button variant="ghost" size="sm" onClick={newChat}><SquarePen /> Start over</Button>
          </div>
        )}
        {started ? (
          <StickToBottom className="relative min-h-0 flex-1" resize="smooth" initial="instant">
            <StickToBottom.Content className={cn("mx-auto flex w-full flex-col gap-5 py-6", compact ? "px-4" : "max-w-3xl px-4 md:px-6")}>
              {blocks.map((block) => {
                if (block.type === "human") return <HumanMessage key={block.key} message={block.message} />;
                if (block.type === "steps") return <Steps key={block.key} steps={block.steps} onOpenDocument={setOpenPath} />;
                return <Answer key={block.key} message={block.message} text={block.text} sources={block.sources} canRepeat={block === lastAnswer && !isWaiting} />;
              })}
              {thinking && <Thinking />}
              {requests.map((request, i) => {
                if (!request) return <Alert key={i}><AlertDescription>This agent is waiting for something the chat can&apos;t show. Answer it through the API.</AlertDescription></Alert>;
                return <Approval key={request.id ?? i} request={request} chattingWith={assistant?.name} disabled={isLoading} onDecide={(response) => decide(request.id, response)} />;
              })}
              {error != null && (
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertDescription className="flex items-start justify-between gap-3">
                    <span className="wrap-anywhere">The agent couldn&apos;t finish. {reasonOf(error)}</span>
                    <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={() => setHideError(error)}><X /></Button>
                  </AlertDescription>
                </Alert>
              )}
            </StickToBottom.Content>
            <ScrollToEnd />
          </StickToBottom>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            {assistant && <AssistantTile assistant={assistant} className={compact ? "size-14" : "size-20"} />}
            <h2 className={compact ? "text-lg font-medium" : "text-2xl font-medium"}>{name}</h2>
            <p dir="auto" className="max-w-md text-sm wrap-anywhere text-muted-foreground">{disabledReason ?? assistant?.description}</p>
          </div>
        )}
        <div className={cn("w-full shrink-0 pb-3 md:pb-5", compact ? "px-3" : "mx-auto max-w-3xl px-3 md:px-6")}>
          {isWaiting && <p className="mb-2 text-center text-xs text-muted-foreground">Answer the request above to go on.</p>}
          <Composer
            placeholder={isWaiting ? "Waiting for your answer above" : `Message ${name}`}
            onSend={send}
            onStop={() => stream.stop()}
            isLoading={isLoading}
            disabled={isWaiting || !!disabledReason}
            autoFocus={beside}
          />
        </div>
      </div>

      {beside && openDocument && (
        <aside className="w-[46%] max-w-3xl shrink-0 border-l"><DocumentView key={openDocument.path} document={openDocument} onClose={() => setOpenPath(null)} /></aside>
      )}
      {beside && !openDocument && started && hasPanel && panelOpen && (
        <aside aria-label="About this chat" className="w-72 shrink-0 overflow-y-auto border-l bg-muted xl:w-80">{panel}</aside>
      )}

      {!beside && (
        <>
          <SideSheet open={sheet === "panel"} onClose={() => setSheet(null)} title="About this chat">{panel}</SideSheet>
          <SideSheet open={!!openDocument} onClose={() => setOpenPath(null)} title={openPath ?? "Document"} wide>
            {openDocument && <DocumentView key={openDocument.path} document={openDocument} onClose={() => setOpenPath(null)} />}
          </SideSheet>
          {!compact && (
            <SideSheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Earlier chats" side="left">
              <History onPick={() => setHistoryOpen(false)} />
            </SideSheet>
          )}
        </>
      )}
    </div>
  );
}
