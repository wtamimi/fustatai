"use client";

import { DragEvent, FormEvent, useRef, useState } from "react";
import { CircleAlert, Globe, Loader2, Upload, X } from "lucide-react";
import { apiErrorMessage } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { KnowledgeDocument } from "@/studio/lib/types/knowledge";

const FILE_TYPES = ".pdf,.docx,.md,.markdown,.txt";

function WebPageDialog({ knowledgeId, onClose, onAdded }: { knowledgeId: string; onClose: () => void; onAdded: () => Promise<unknown> }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return setError("Paste the address of the page");
    setAdding(true);
    try {
      await knowledgeApi.addPage(knowledgeId, url.trim());
      await onAdded();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add the page"));
      setAdding(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !adding && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a web page</DialogTitle>
          <DialogDescription>It reads the text of this one page, not the rest of the site. Refresh it later to read it again.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="min-w-0 space-y-5">
          <Field label="Address" error={error} hint="A link to a PDF works too.">
            {(control) => <Input {...control} type="url" autoFocus value={url} onChange={(e) => { setUrl(e.target.value); setError(undefined); }} placeholder="https://example.com/opening-hours" />}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={adding}>Cancel</Button>
            <Button type="submit" disabled={adding}>{adding && <Loader2 className="animate-spin" />} Add</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface AddDocumentsProps {
  knowledgeId: string;
  documents: KnowledgeDocument[];
  onChanged: () => Promise<unknown>;
}

/** Files, dropped or picked, and web pages. */
export function AddDocuments({ knowledgeId, documents, onChanged }: AddDocumentsProps) {
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [addingPage, setAddingPage] = useState(false);
  const [uploading, setUploading] = useState<{ name: string; number: number; of: number } | null>(null);
  const [refused, setRefused] = useState<{ name: string; reason: string }[]>([]);
  /** Files with the name of one that is already here. */
  const [toReplace, setToReplace] = useState<File[]>([]);

  // One at a time, so that a bad one doesn't hold back the others and the first shows up soon.
  const upload = async (files: File[], replace = false) => {
    for (const [index, file] of files.entries()) {
      setUploading({ name: file.name, number: index + 1, of: files.length });
      try {
        await knowledgeApi.upload(knowledgeId, file, replace);
        await onChanged();
      } catch (error) {
        const reason = apiErrorMessage(error, "Could not add it");
        setRefused((before) => [...before, { name: file.name, reason }]);
      }
    }
    setUploading(null);
  };

  const add = async (files: File[]) => {
    if (!files.length || uploading) return;
    setRefused([]);
    const here = new Set(documents.filter((d) => !d.url).map((d) => d.name));
    setToReplace(files.filter((file) => here.has(file.name)));
    await upload(files.filter((file) => !here.has(file.name)));
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    add([...event.dataTransfer.files]);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => { event.preventDefault(); setOver(true); }}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(false)}
        onDrop={onDrop}
        className={cn("flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-5 py-7 text-center", over ? "border-primary bg-accent" : "border-input")}
      >
        {uploading ? (
          <p role="status" className="flex min-h-14 max-w-full items-center gap-2 text-sm"><Loader2 className="size-4 shrink-0 animate-spin text-primary" /><span className="truncate">Adding {uploading.name}{uploading.of > 1 && `, ${uploading.number} of ${uploading.of}`}</span></p>
        ) : (
          <>
            <div>
              <p className="font-medium">Drop files here</p>
              <p className="text-sm text-muted-foreground">PDF, Word, Markdown or plain text, up to 20 MB each</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <input
                ref={picker} type="file" multiple hidden accept={FILE_TYPES} aria-label="Files to add"
                onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }}
              />
              <Button onClick={() => picker.current?.click()}><Upload /> Choose files</Button>
              <Button variant="outline" onClick={() => setAddingPage(true)}><Globe /> Add a web page</Button>
            </div>
          </>
        )}
      </div>

      {refused.length > 0 && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription className="flex items-start justify-between gap-3">
            <ul className="min-w-0 space-y-1 text-destructive">{refused.map(({ name, reason }, i) => <li key={i} className="wrap-anywhere"><span className="font-medium">{name}</span> wasn&apos;t added. {reason}</li>)}</ul>
            <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={() => setRefused([])}><X /></Button>
          </AlertDescription>
        </Alert>
      )}

      <AlertDialog open={toReplace.length > 0 && !uploading} onOpenChange={(open) => !open && setToReplace([])}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{toReplace.length === 1 ? `Replace ${toReplace[0].name}?` : `Replace ${toReplace.length} documents?`}</AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              {toReplace.length === 1 ? "A document with this name is" : `${toReplace.map((file) => file.name).join(", ")} are`} already here. Agents find the old text until the new one is read.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep the old</AlertDialogCancel>
            <AlertDialogAction onClick={() => upload(toReplace, true)}>Replace</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {addingPage && <WebPageDialog knowledgeId={knowledgeId} onClose={() => setAddingPage(false)} onAdded={onChanged} />}
    </div>
  );
}
