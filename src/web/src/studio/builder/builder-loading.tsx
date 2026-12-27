import Link from "next/link";
import { CircleAlert, Cpu } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { EmptyState, Page } from "@/shared/ui/page";
import { Skeleton } from "@/shared/ui/skeleton";

/** Shown while a builder's data loads, or when it can't be. */
export function BuilderLoading({ error }: { error?: string | null }) {
  if (error) return <Page><EmptyState icon={<CircleAlert />} title="This page couldn't load">{error}</EmptyState></Page>;
  return (
    <Page className="max-w-3xl" aria-busy>
      <div className="flex gap-5"><Skeleton className="size-18 rounded-2xl" /><div className="flex-1 space-y-3"><Skeleton className="h-9" /><Skeleton className="h-16" /></div></div>
      <Skeleton className="h-24" />
      <Skeleton className="h-48" />
    </Page>
  );
}

export function NeedsModel({ what }: { what: string }) {
  return (
    <Page>
      <EmptyState icon={<Cpu />} title="Connect a model first" action={<Button asChild><Link href="/studio/models">Connect a model</Link></Button>}>
        {what} runs on a model from OpenAI, Anthropic, Gemini, Groq, Ollama or any server that speaks OpenAI&apos;s API.
      </EmptyState>
    </Page>
  );
}
