"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  Settings,
  X,
} from "lucide-react";
import { WORKSPACE_NAV_GROUPS } from "@/components/layout/nav-items";
import { PinwheelMark } from "@/components/shared/mathical-primitives";
import { useWorkspace } from "@/hooks/use-workspace";
import { getStageMeta } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";

export function CofoundXLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <PinwheelMark className="h-7 w-7" color="#f67adf" />
      {!compact && (
        <div className="min-w-0">
          <span className="block text-base font-black tracking-tight lowercase text-[#f67adf] leading-none">
            cofoundx
          </span>
          <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-[#888888]">
            Startup OS
          </span>
        </div>
      )}
    </div>
  );
}

export function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  mobileClose,
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  mobileClose?: () => void;
}) {
  const pathname = usePathname();
  const { startup, demoMode, health } = useWorkspace();

  return (
    <div className="flex h-full flex-col bg-[#0d0d0d] text-white">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-[#222222] px-4">
        <Link
          href="/"
          onClick={onNavigate}
          title="View CofoundX Landing Page"
          className="focus-visible:outline-2 focus-visible:outline-[#f67adf] rounded-full"
        >
          <CofoundXLogo compact={collapsed} />
        </Link>

        {mobileClose ? (
          <button
            type="button"
            onClick={mobileClose}
            aria-label="Close navigation menu"
            className="rounded-full p-1.5 text-[#a3a3a3] hover:bg-[#282828] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:flex h-7 w-7 items-center justify-center rounded-full bg-[#191919] text-[#a3a3a3] transition-colors hover:bg-[#282828] hover:text-white cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )
        )}
      </div>

      {/* Startup Workspace Identity */}
      {!collapsed && (
        <div className="border-b border-[#222222] px-3.5 py-3">
          <Link
            href={startup ? "/company" : "/onboarding"}
            onClick={onNavigate}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[#191919] px-3.5 py-2.5 transition-colors hover:bg-[#282828]"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#fff4c4]">
                {startup ? startup.name : "Setup Startup"}
              </p>
              <p className="truncate text-[11px] text-[#a3a3a3]">
                {startup
                  ? `${getStageMeta(startup.stage).label} Stage`
                  : "Start onboarding"}
              </p>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#504bef] text-white">
              <Compass className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      )}

      {/* Navigation groups */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1.5">
            {!collapsed && (
              <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#666666]">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(`${item.href}/`));
                const Icon = item.icon;
                const isHealthItem = item.href === "/health";
                const badge = isHealthItem
                  ? health.score === null
                    ? "—"
                    : String(health.score)
                  : item.badge;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? `${item.label}${isHealthItem ? `: ${badge}` : ""}` : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-[13px] transition-colors",
                        collapsed && "justify-center px-2",
                        active
                          ? "bg-[#f67adf] font-bold text-black"
                          : "font-medium text-[#d4d4d4] hover:bg-[#191919] hover:text-white"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-black" : "text-[#a3a3a3]"
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {badge && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                isHealthItem &&
                                  (active
                                    ? "bg-black text-[#e0ef4a]"
                                    : "bg-[#e0ef4a] text-black"),
                                !isHealthItem &&
                                  (active
                                    ? "bg-black text-[#e0ef4a]"
                                    : "bg-[#9f8b71] text-black")
                              )}
                            >
                              {badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom workspace status & settings */}
      <div className="border-t border-[#222222] p-3">
        {!collapsed && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#191919] px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#e0ef4a] text-black">
                <FlaskConical className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold text-white">
                  {demoMode ? "Demo Mode Active" : "Backend Connected"}
                </p>
                <p className="truncate text-[10px] text-[#a3a3a3]">
                  Founder Workspace
                </p>
              </div>
            </div>
            <Link
              href="/settings"
              onClick={onNavigate}
              aria-label="Open workspace settings"
              className="rounded-full p-1.5 text-[#a3a3a3] hover:bg-[#282828] hover:text-white"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function AppSidebar() {
  const { sidebarCollapsed, setSidebarCollapsed } = useWorkspace();

  return (
    <aside
      className={cn(
        "hidden lg:block shrink-0 border-r border-[#222222] transition-all duration-200",
        sidebarCollapsed ? "w-[72px]" : "w-[256px]"
      )}
    >
      <div className="sticky top-0 h-screen">
        <SidebarContent
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>
    </aside>
  );
}
