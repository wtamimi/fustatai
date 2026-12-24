import { BookOpenCheck, Bot, BrainCog, KeyRound, LayoutGrid, type LucideIcon, MessagesSquare, Server, Workflow } from "lucide-react";

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
}

export const NAVIGATION: { title: string; items: NavItem[] }[] = [
  { title: "Hub", items: [{ title: "Chats", url: "/hub", icon: MessagesSquare }] },
  {
    title: "Studio",
    items: [
      { title: "Overview", url: "/studio", icon: LayoutGrid },
      { title: "Agents", url: "/studio/agents", icon: Bot },
      { title: "Orchestrators", url: "/studio/orchestrators", icon: BrainCog },
      { title: "Designer", url: "/studio/designer", icon: Workflow },
      { title: "Skills", url: "/studio/skills", icon: BookOpenCheck },
      { title: "MCP Servers", url: "/studio/mcp-servers", icon: Server },
      { title: "LLM Connections", url: "/studio/llm-connections", icon: KeyRound },
    ],
  },
];

/** The menu item a page belongs to. An orchestrator's canvas counts as the Designer. */
export function activeItem(pathname: string): NavItem | undefined {
  const items = NAVIGATION.flatMap((group) => group.items);
  if (/^\/studio\/orchestrators\/[^/]+\/designer$/.test(pathname)) return items.find((i) => i.url === "/studio/designer");
  return items
    .filter((i) => pathname === i.url || (i.url !== "/studio" && pathname.startsWith(`${i.url}/`)))
    .sort((a, b) => b.url.length - a.url.length)[0];
}
