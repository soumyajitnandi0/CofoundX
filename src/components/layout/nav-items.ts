import {
  Bot,
  Briefcase,
  Building2,
  Database,
  Gauge,
  LayoutDashboard,
  MessageSquareText,
  Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const WORKSPACE_NAV_GROUPS: NavGroup[] = [
  {
    title: "Main",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Co-Founder Chat", href: "/chat", icon: MessageSquareText },
      { label: "Company Profile", href: "/company", icon: Building2 },
      { label: "Executive Team", href: "/executives", icon: Briefcase },
      { label: "Department Agents", href: "/agents", icon: Bot },
      { label: "Company Memory", href: "/memory", icon: Database },
      { label: "Startup Health", href: "/health", icon: Gauge },
    ],
  },
  {
    title: "Management",
    items: [{ label: "Settings", href: "/settings", icon: Settings }],
  },
];

export const ROUTE_TITLES: Record<string, { title: string; parent?: string }> = {
  "/dashboard": { title: "Startup Overview" },
  "/chat": { title: "AI Co-Founder Chat" },
  "/company": { title: "Company Profile" },
  "/executives": { title: "Executive Team" },
  "/agents": { title: "Department Agents" },
  "/executives/ceo": { title: "CEO Perspective", parent: "Executive Team" },
  "/executives/cfo": { title: "CFO Perspective", parent: "Executive Team" },
  "/executives/cto": { title: "CTO Perspective", parent: "Executive Team" },
  "/executives/cpo": { title: "CPO Perspective", parent: "Executive Team" },
  "/executives/cmo": { title: "CMO Perspective", parent: "Executive Team" },
  "/memory": { title: "Company Memory" },
  "/health": { title: "Startup Health" },
  "/evaluations": { title: "Evaluation Center" },
  "/insights": { title: "Market & Fundraising" },
  "/settings": { title: "Settings" },
};
