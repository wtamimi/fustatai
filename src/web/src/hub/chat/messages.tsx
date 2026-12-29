"use client";

import { useState } from "react";
import type { Message as ChatMessage } from "@langchain/langgraph-sdk";
import { ChevronLeft, ChevronRight, Pencil, RefreshCw } from "lucide-react";
import { type Base64ContentBlock, isBase64ContentBlock } from "@/hub/lib/multimodal-utils";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Bubble, Message, MessageContent, MessageFooter } from "@/shared/ui/message";
import { Textarea } from "@/shared/ui/textarea";
import { FileBlock } from "./composer";
import { CopyButton } from "./copy-button";
import { Markdown } from "./markdown";
import { STREAM_MODE, useChat } from "./stream";
import { Sources } from "./sources";
import { contentText, type Source } from "./transcript";

const ON_HOVER = "opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 max-md:opacity-100";

/** Steps through the versions of a message that was edited or written again. */
function Versions({ message }: { message: ChatMessage }) {
  const { stream } = useChat();
  const { branch, branchOptions } = stream.getMessagesMetadata(message) ?? {};
  if (!branch || !branchOptions || branchOptions.length < 2) return null;
  const index = branchOptions.indexOf(branch);
  return (
    <span className="flex items-center">
      <Button variant="ghost" size="icon-xs" aria-label="Earlier version" disabled={stream.isLoading || index <= 0} onClick={() => stream.setBranch(branchOptions[index - 1])}><ChevronLeft /></Button>
      {index + 1} of {branchOptions.length}
      <Button variant="ghost" size="icon-xs" aria-label="Later version" disabled={stream.isLoading || index >= branchOptions.length - 1} onClick={() => stream.setBranch(branchOptions[index + 1])}><ChevronRight /></Button>
    </span>
  );
}

export function HumanMessage({ message }: { message: ChatMessage }) {
  const { stream } = useChat();
  const [draft, setDraft] = useState<string | null>(null);
  const text = contentText(message.content);
  const files = Array.isArray(message.content) ? (message.content as unknown[]).filter(isBase64ContentBlock) as Base64ContentBlock[] : [];

  const resend = () => {
    const before = stream.getMessagesMetadata(message)?.firstSeenState;
    const edited = { type: "human", content: [{ type: "text", text: draft! }, ...files] } as ChatMessage;
    setDraft(null);
    stream.submit({ messages: [edited] }, {
      checkpoint: before?.parent_checkpoint,
      streamMode: STREAM_MODE,
      optimisticValues: (previous) => (before?.values ? { ...before.values, messages: [...(before.values.messages ?? []), edited] } : previous),
    });
  };

  return (
    <Message align="end">
      <MessageContent>
        {files.length > 0 && <div data-slot="files" className="flex flex-wrap justify-end gap-2">{files.map((block, i) => <FileBlock key={i} block={block} />)}</div>}
        {draft !== null ? (
          <div data-slot="edit" className="w-full max-w-xl space-y-2">
            <Textarea aria-label="Edit your message" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
              <Button size="sm" disabled={!draft.trim()} onClick={resend}>Send again</Button>
            </div>
          </div>
        ) : (
          text && <Bubble dir="auto" className="whitespace-pre-wrap">{text}</Bubble>
        )}
        {draft === null && (
          <MessageFooter className={cn(ON_HOVER, "-mb-6 max-md:-mb-4")}>
            <Versions message={message} />
            <CopyButton text={text} label="Copy your message" />
            <Button variant="ghost" size="icon-sm" aria-label="Edit your message" title="Edit" disabled={stream.isLoading} onClick={() => setDraft(text)}><Pencil /></Button>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

export function Answer({ message, text, sources, canRepeat }: { message: ChatMessage; text: string; sources?: Source[]; canRepeat: boolean }) {
  const { stream } = useChat();
  const again = () => stream.submit(undefined, {
    checkpoint: stream.getMessagesMetadata(message)?.firstSeenState?.parent_checkpoint,
    streamMode: STREAM_MODE,
  });
  return (
    <Message>
      <MessageContent>
        <Markdown>{text}</Markdown>
        {sources && <Sources sources={sources} />}
        <MessageFooter className={cn(ON_HOVER, "-ml-2")}>
          <CopyButton text={text} label="Copy the answer" />
          {canRepeat && <Button variant="ghost" size="icon-sm" aria-label="Write it again" title="Write it again" disabled={stream.isLoading} onClick={again}><RefreshCw /></Button>}
          <Versions message={message} />
        </MessageFooter>
      </MessageContent>
    </Message>
  );
}

export function Thinking() {
  return (
    <div role="status" aria-label="Working on it" className="flex h-8 items-center gap-1.5">
      {[0, 1, 2].map((i) => <span key={i} className="size-2 rotate-45 animate-pulse bg-primary" style={{ animationDelay: `${i * 200}ms` }} />)}
    </div>
  );
}
