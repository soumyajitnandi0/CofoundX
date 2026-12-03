"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Briefcase, Database, Search } from "lucide-react";
import { WORKSPACE_NAV_GROUPS } from "@/components/layout/nav-items";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/hooks/use-workspace";
import { ACTIVE_EXECUTIVE_ROLE_IDS, EXECUTIVE_ROLES } from "@/lib/constants/cofoundx";

export function CommandPalette() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, memoryEntries, openMemoryDrawer } =
    useWorkspace();
  const [query, setQuery] = React.useState("");

  const handleOpenChange = (open: boolean) => {
    if (!open) setQuery("");
    setCommandOpen(open);
  };

  const lower = query.trim().toLowerCase();

  const navMatches = WORKSPACE_NAV_GROUPS.flatMap((g) => g.items).filter((item) =>
    item.label.toLowerCase().includes(lower)
  );

  const executiveMatches = ACTIVE_EXECUTIVE_ROLE_IDS.map(
    (id) => EXECUTIVE_ROLES[id]
  ).filter(
    (role) =>
      role.title.toLowerCase().includes(lower) ||
      role.subtitle.toLowerCase().includes(lower)
  );

  const memoryMatches = memoryEntries
    .filter(
      (m) =>
        m.title.toLowerCase().includes(lower) ||
        m.content.toLowerCase().includes(lower)
    )
    .slice(0, 5);

  const navigate = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <Dialog open={commandOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Search CofoundX Workspace</DialogTitle>
          <DialogDescription>
            Jump to pages, executive perspectives, or company memory entries.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-[#2e2e2e] px-4 py-3">
          <Search className="mr-2.5 h-4 w-4 text-[#f67adf]" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, executive roles, or company memory..."
            className="border-0 bg-transparent px-0 focus:ring-0"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-3 space-y-4">
          {navMatches.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#888888]">
                Workspace Pages
              </p>
              {navMatches.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-white hover:bg-[#282828] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[#f67adf]" />
                      {item.label}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#888888]" />
                  </button>
                );
              })}
            </div>
          )}

          {executiveMatches.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#888888]">
                Executive Perspectives
              </p>
              {executiveMatches.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => navigate(`/executives/${role.id}`)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-white hover:bg-[#282828] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Briefcase className="h-4 w-4 text-[#e0ef4a]" />
                    <span className="font-semibold">{role.title}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#888888]" />
                </button>
              ))}
            </div>
          )}

          {memoryMatches.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#888888]">
                Company Memory
              </p>
              {memoryMatches.map((mem) => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    openMemoryDrawer(mem.id);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs text-white hover:bg-[#282828] cursor-pointer"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Database className="h-4 w-4 shrink-0 text-[#fff4c4]" />
                    <span className="truncate font-semibold">{mem.title}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[#282828] px-2 py-0.5 text-[10px] font-bold uppercase text-[#ffb249]">
                    {mem.entryType}
                  </span>
                </button>
              ))}
            </div>
          )}

          {navMatches.length === 0 &&
            executiveMatches.length === 0 &&
            memoryMatches.length === 0 && (
              <p className="py-6 text-center text-xs text-[#a3a3a3]">
                No matches found for &ldquo;{query}&rdquo;.
              </p>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
