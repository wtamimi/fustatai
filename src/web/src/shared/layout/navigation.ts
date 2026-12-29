import { BookOpenCheck, Bot, Cpu, Home, LibraryBig, type LucideIcon, MessagesSquare, Network, Plug } from "lucide-react";

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
}

export const NAVIGATION: { title?: string; items: NavItem[] }[] = [
  { items: [{ title: "Home", url: "/home", icon: Home }] },
  { title: "Hub", items: [{ title: "Chats", url: "/hub", icon: MessagesSquare }] },
  {
    title: "Studio",
    items: [
      { title: "Agents", url: "/studio/agents", icon: Bot },
      { title: "Teams", url: "/studio/teams", icon: Network },
      { title: "Skills", url: "/studio/skills", icon: BookOpenCheck },
      { title: "Knowledge", url: "/studio/knowledge", icon: LibraryBig },
      { title: "Tools", url: "/studio/tools", icon: Plug },
      { title: "Models", url: "/studio/models", icon: Cpu },
    ],
  },
];

/** The menu item a page belongs to. */
export function activeItem(pathname: string): NavItem | undefined {
  return NAVIGATION.flatMap((group) => group.items).find((item) => pathname === item.url || pathname.startsWith(`${item.url}/`));
}
