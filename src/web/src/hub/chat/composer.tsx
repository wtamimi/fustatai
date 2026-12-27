"use client";

import { FormEvent, ReactNode, useRef, useState } from "react";
import type { Message } from "@langchain/langgraph-sdk";
import { ArrowUp, FileText, Paperclip, Square, X } from "lucide-react";
import { useFileUpload } from "@/hub/hooks/use-file-upload";
import type { Base64ContentBlock } from "@/hub/lib/multimodal-utils";
import { cn } from "@/shared/lib/utils";
import { Attachment, AttachmentMedia, AttachmentTitle } from "@/shared/ui/attachment";
import { Button } from "@/shared/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/shared/ui/input-group";

export function FileBlock({ block, onRemove }: { block: Base64ContentBlock; onRemove?: () => void }) {
  const name = String(block.metadata?.name ?? block.metadata?.filename ?? (block.type === "image" ? "Image" : "PDF"));
  return (
    <Attachment>
      <AttachmentMedia>
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the person's own file */}
        {block.type === "image" ? <img src={`data:${block.mime_type};base64,${block.data}`} alt="" /> : <FileText />}
      </AttachmentMedia>
      <AttachmentTitle title={name}>{name}</AttachmentTitle>
      {onRemove && <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${name}`} onClick={onRemove}><X /></Button>}
    </Attachment>
  );
}

interface ComposerProps {
  placeholder: string;
  onSend: (content: Message["content"]) => void;
  /** While an answer is being written: shows Stop instead of Send. */
  onStop?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Extra controls on the left, e.g. the agent picker on Home. */
  children?: ReactNode;
  className?: string;
  tall?: boolean;
}

/** The message box: text, images and PDFs. Enter sends, Shift+Enter starts a new line. */
export function Composer({ placeholder, onSend, onStop, isLoading, disabled, autoFocus, children, className, tall }: ComposerProps) {
  const [text, setText] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { contentBlocks, setContentBlocks, handleFileUpload, dropRef, removeBlock, dragOver, handlePaste } = useFileUpload();
  const canSend = !disabled && !isLoading && (text.trim().length > 0 || contentBlocks.length > 0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    onSend([...(text.trim() ? [{ type: "text", text }] : []), ...contentBlocks] as Message["content"]);
    setText("");
    setContentBlocks([]);
  };

  return (
    <form ref={form} onSubmit={submit} className={className}>
      <InputGroup ref={dropRef} className={cn(dragOver && "border-2 border-dashed border-primary", disabled && "bg-muted")}>
        {contentBlocks.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {contentBlocks.map((block, i) => <FileBlock key={i} block={block} onRemove={() => removeBlock(i)} />)}
          </div>
        )}
        <div className={cn("flex w-full", tall ? "flex-col" : "items-end")}>
          <InputGroupTextarea
            aria-label="Message"
            value={text}
            disabled={disabled}
            autoFocus={autoFocus}
            onChange={(e) => setText(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                form.current?.requestSubmit();
              }
            }}
            placeholder={placeholder}
            className={cn("max-h-60", tall ? "min-h-16" : "min-h-13")}
          />
          <InputGroupAddon className={tall ? undefined : "w-auto pt-2 pb-2 pl-0"}>
            {children}
            <input ref={picker} type="file" multiple hidden accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" onChange={handleFileUpload} />
            <InputGroupButton aria-label="Attach an image or PDF" title="Attach an image or PDF" disabled={disabled} onClick={() => picker.current?.click()}>
              <Paperclip />
            </InputGroupButton>
            {isLoading && onStop ? (
              <InputGroupButton variant="secondary" aria-label="Stop" title="Stop" onClick={onStop} className={tall ? "ml-auto" : undefined}><Square className="fill-current" /></InputGroupButton>
            ) : (
              <InputGroupButton type="submit" variant="default" aria-label="Send" title="Send" disabled={!canSend} className={tall ? "ml-auto" : undefined}><ArrowUp /></InputGroupButton>
            )}
          </InputGroupAddon>
        </div>
      </InputGroup>
    </form>
  );
}
