"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { AppSidebar, SidebarContent } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { CommandPalette } from "@/components/layout/command-palette";
import { MemoryDetailDrawer } from "@/components/memory/memory-detail-drawer";
import { ToastViewport } from "@/components/ui/toast";
import { useWorkspace } from "@/hooks/use-workspace";
import { PROTOTYPE_DISCLAIMER } from "@/lib/constants/cofoundx";

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const { demoMode } = useWorkspace();
  const pathname = usePathname();
  const isChatPage = pathname === "/chat";

  return (
    <div
      className={`flex bg-black text-white ${
        isChatPage ? "h-dvh overflow-hidden" : "min-h-screen"
      }`}
    >
      <React.Suspense
        fallback={
          <aside className="hidden lg:block w-[256px] shrink-0 bg-[#0d0d0d]" />
        }
      >
        <AppSidebar />
      </React.Suspense>

      {/* Mobile slide-over navigation */}
      <DialogPrimitive.Root open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/75 lg:hidden" />
          <DialogPrimitive.Content
            aria-label="Mobile navigation"
            className="fixed inset-y-0 left-0 z-50 w-72 focus:outline-none lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">
              CofoundX Navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Navigate between CofoundX workspace sections.
            </DialogPrimitive.Description>
            <React.Suspense fallback={null}>
              <SidebarContent
                onNavigate={() => setMobileNavOpen(false)}
                mobileClose={() => setMobileNavOpen(false)}
              />
            </React.Suspense>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          isChatPage ? "h-full min-h-0 overflow-hidden" : ""
        }`}
      >
        <React.Suspense
          fallback={<div className="h-16 border-b border-[#222222] bg-black" />}
        >
          <AppTopbar onOpenMobileNav={() => setMobileNavOpen(true)} />
        </React.Suspense>

        {demoMode && (
          <div className="border-b border-[#222222] bg-[#191919] px-4 py-2 text-[11px] text-[#ffb249] lg:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                Frontend Demo Mode — Simulated AI responses, sample extraction previews, and local browser persistence only.
              </span>
            </div>
          </div>
        )}

        <main
          className={
            isChatPage
              ? "flex min-h-0 flex-1 overflow-hidden px-3 py-3 lg:px-4 lg:py-4"
              : "flex-1 px-4 py-6 lg:px-6"
          }
        >
          <div
            className={
              isChatPage
                ? "flex min-h-0 w-full flex-1"
                : "mx-auto max-w-7xl"
            }
          >
            {children}
          </div>
        </main>

        {!isChatPage && (
          <footer className="border-t border-[#222222] bg-[#0d0d0d] px-4 py-3.5 text-[11px] leading-4 text-[#a3a3a3] lg:px-6">
            <div className="mx-auto max-w-7xl">{PROTOTYPE_DISCLAIMER}</div>
          </footer>
        )}
      </div>

      <MemoryDetailDrawer />
      <CommandPalette />
      <ToastViewport />
    </div>
  );
}
