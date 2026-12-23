import Link from "next/link";
import { BookOpenCheck, Bot, BrainCog, KeyRound, MessagesSquare, Server, Workflow } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

const STEPS = [
  { href: "/studio/llm-connections", icon: KeyRound, title: "1. Add an LLM connection", text: "OpenAI, Anthropic, Gemini, Groq, Ollama or any OpenAI-compatible server." },
  { href: "/studio/mcp-servers", icon: Server, title: "2. Add MCP servers", text: "Give agents tools. Supervised servers ask you before each tool call." },
  { href: "/studio/skills", icon: BookOpenCheck, title: "3. Write skills", text: "Reusable instructions in SKILL.md folders that agents read when needed." },
  { href: "/studio/agents", icon: Bot, title: "4. Build agents", text: "Standard agents, or deep agents that plan, take notes and delegate. AI generate can draft one." },
  { href: "/studio/orchestrators", icon: BrainCog, title: "5. Combine them", text: "An orchestrator hands work to its agents. Use the forms or the drag-and-drop designer." },
  { href: "/hub", icon: MessagesSquare, title: "6. Run them in the Hub", text: "Published agents appear in the Hub, and every one is also an API." },
];

export default function StudioHome() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Agent Studio</h1>
        <p className="text-muted-foreground">Build, test and publish agents. Everything you create belongs to your account.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {STEPS.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader>
                <Icon className="mb-2 h-6 w-6 text-primary" />
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription>{text}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
      <Card className="mt-8">
        <CardContent className="flex items-start gap-3 pt-6 text-sm text-muted-foreground">
          <Workflow className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Every agent and orchestrator is reachable through the LangGraph-compatible chat API at
            <code className="mx-1 rounded bg-muted px-1">/api/v1/chat</code>
            with its id as the assistant id, so any LangGraph SDK client can call it with your token.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
