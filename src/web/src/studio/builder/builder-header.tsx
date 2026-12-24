"use client";

import Link from "next/link";
import { ReactNode, useEffect, useState } from "react";
import { Check, Loader2, Rocket, Save } from "lucide-react";
import { HeaderTitle, PageHeader } from "@/shared/layout/app-header";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";

export const CATEGORIES = ["Sales", "Marketing", "HR", "Communication", "IT", "Productivity", "Developer"];

interface BuilderHeaderProps {
  tile: ReactNode;
  name: string;
  /** null while it isn't saved yet. */
  id: string | null;
  published: boolean;
  category: string;
  dirty: boolean;
  /** Something would be lost by leaving. */
  atRisk?: boolean;
  saving: boolean;
  onSave: () => void;
  onPublish: (published: boolean, category: string) => Promise<boolean>;
  actions?: ReactNode;
}

/** The top bar of the agent and team builders: what it is, Save and Publish. */
export function BuilderHeader({ tile, name, id, published, category, dirty, atRisk = dirty, saving, onSave, onPublish, actions }: BuilderHeaderProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(category);

  useEffect(() => {
    if (!atRisk) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Links inside the app don't unload the page, so they need their own question.
    const onLink = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || event.ctrlKey || event.metaKey) return;
      if (!window.confirm("Leave without saving your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onLink, true);
    };
  }, [atRisk]);

  const publish = async (value: boolean) => {
    if (await onPublish(value, picked)) setOpen(false);
  };

  return (
    <>
      <PageHeader
        actions={
          <>
            {actions}
            <Button variant="outline" onClick={onSave} disabled={saving || !dirty} aria-label="Save">
              {saving ? <Loader2 className="animate-spin" /> : <Save />} <span className="max-md:hidden">Save</span>
            </Button>
            <Button onClick={() => { setPicked(category); setOpen(true); }} disabled={saving} aria-label={published ? "Published" : "Publish"} variant={published ? "secondary" : "default"}>
              {published ? <Check /> : <Rocket />} <span className="max-md:hidden">{published ? "Published" : "Publish"}</span>
            </Button>
          </>
        }
      >
        {tile}
        <HeaderTitle>{name}</HeaderTitle>
        <Badge variant="secondary" className={`max-lg:hidden ${published ? "bg-success-soft text-success" : ""}`}>
          {id === null ? "Not saved yet" : dirty ? "Unsaved changes" : published ? "In the Hub" : "Not published yet"}
        </Badge>
      </PageHeader>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{published ? `${name} is published` : `Publish ${name}`}</DialogTitle>
            <DialogDescription>
              {published ? "You can find it on Home and in Chats." : "It will show up on Home and in Chats, so you can use it day to day. Any changes you made are saved too."}
            </DialogDescription>
          </DialogHeader>
          <Field label="Category" hint="Groups it with similar ones in Chats.">
            {(control) => (
              <Select value={picked} onValueChange={setPicked}>
                <SelectTrigger className="w-full" {...control}><SelectValue /></SelectTrigger>
                <SelectContent>{[...new Set([...CATEGORIES, picked])].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </Field>
          <DialogFooter>
            {published && <Button variant="outline" disabled={saving} onClick={() => publish(false)}>Take it out of the Hub</Button>}
            {published && picked === category && id ? (
              <Button asChild><Link href={`/hub/c/${id}`}>Open in the Hub</Link></Button>
            ) : (
              <Button disabled={saving} onClick={() => publish(true)}>{published ? "Save category" : "Publish"}</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
