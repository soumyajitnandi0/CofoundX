"use client";

import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Eraser,
  FlaskConical,
  Home,
  LogIn,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  User,
} from "lucide-react";
import { ROUTE_TITLES } from "@/components/layout/nav-items";
import { AiProviderSwitcher } from "@/components/shared/ai-provider-switcher";
import { RelativeTime } from "@/components/shared/relative-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/hooks/use-workspace";
import {
  getStageMeta,
  MAX_STARTUP_WORKSPACES,
} from "@/lib/constants/cofoundx";

export function AppTopbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const {
    startup,
    startupWorkspaces,
    switchStartupWorkspace,
    currentUser,
    authToken,
    logout,
    demoMode,
    emptyMode,
    notifications,
    markAllNotificationsRead,
    setCommandOpen,
    resetToDemoWorkspace,
    clearToEmptyWorkspace,
  } = useWorkspace();

  const routeInfo = ROUTE_TITLES[pathname] ?? { title: "CofoundX Workspace" };
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#222222] bg-black/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#191919] text-white hover:bg-[#282828] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Breadcrumb / Page Title */}
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          {authToken && startupWorkspaces.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex max-w-28 items-center gap-1.5 truncate text-[11px] font-semibold text-[#a3a3a3] hover:text-white sm:max-w-52 sm:text-xs"
                  aria-label="Switch startup workspace"
                >
                  <span className="truncate">{startup?.name ?? "Workspaces"}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72">
                <DropdownMenuLabel>Your startup workspaces</DropdownMenuLabel>
                {startupWorkspaces.map((workspace) => (
                  <DropdownMenuItem
                    key={workspace.id}
                    onClick={() => void switchStartupWorkspace(workspace.id)}
                    className="justify-between"
                  >
                    <span className="truncate">{workspace.name}</span>
                    {workspace.id === currentUser?.activeCompanyId && (
                      <Check className="h-3.5 w-3.5 text-[#e0ef4a]" />
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {startupWorkspaces.length < MAX_STARTUP_WORKSPACES ? (
                  <DropdownMenuItem asChild>
                    <Link href="/onboarding/new">
                      <Plus className="h-3.5 w-3.5 text-[#f67adf]" />
                      Add startup workspace ({startupWorkspaces.length}/{MAX_STARTUP_WORKSPACES})
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem disabled>
                    {MAX_STARTUP_WORKSPACES}/{MAX_STARTUP_WORKSPACES} workspaces used
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/dashboard"
              className="hidden sm:inline text-xs font-semibold text-[#a3a3a3] hover:text-white"
            >
              {startup ? startup.name : "Workspace"}
            </Link>
          )}
          <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-[#666666]" />
          {routeInfo.parent && (
            <>
              <Link
                href="/executives"
                className="text-xs font-semibold text-[#a3a3a3] hover:text-white"
              >
                {routeInfo.parent}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#666666]" />
            </>
          )}
          <span className="truncate text-sm font-black tracking-tight text-white">
            {routeInfo.title}
          </span>
        </nav>

        {startup && (
          <Badge variant="success" className="hidden md:inline-flex">
            {getStageMeta(startup.stage).label}
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#191919] px-3 py-1.5 text-xs font-semibold text-[#fff4c4] hover:bg-[#282828]"
        >
          <Home className="h-3.5 w-3.5 text-[#f67adf]" />
          Landing
        </Link>

        {/* Global search trigger */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex h-9 items-center gap-2 rounded-full bg-[#191919] px-3.5 text-xs text-[#a3a3a3] transition-colors hover:bg-[#282828] hover:text-white cursor-pointer"
        >
          <Search className="h-3.5 w-3.5 text-[#f67adf]" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden md:inline-flex items-center rounded-full bg-[#282828] px-2 py-0.5 font-mono text-[10px] text-[#fff4c4]">
            ⌘K
          </kbd>
        </button>

        {/* AI Provider quick selector */}
        <AiProviderSwitcher compact className="hidden lg:inline-flex" />

        {/* Demo Mode status pill */}
        <Link
          href="/settings"
          className="hidden sm:inline-flex"
          title="Configure backend connection or Demo Mode in Settings"
        >
          <Badge variant={demoMode ? "warning" : "success"} dot>
            {demoMode ? "Demo Mode" : "Live API"}
          </Badge>
        </Link>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Notifications"
              className="relative h-9 w-9 border-0 bg-[#191919] text-white hover:bg-[#282828]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#f67adf] text-[10px] font-black text-black">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-xs font-bold text-white">
                Workspace Notifications
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-[11px] font-bold text-[#f67adf] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#a3a3a3]">
                No notifications right now.
              </div>
            ) : (
              notifications.map((n) => (
                <DropdownMenuItem key={n.id} asChild>
                  <Link
                    href={n.href || "/dashboard"}
                    className="flex flex-col items-start gap-0.5 py-2"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-bold text-white">{n.title}</span>
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-[#f67adf]" />
                      )}
                    </div>
                    <span className="text-[11px] leading-4 text-[#a3a3a3]">
                      {n.description}
                    </span>
                    <span className="text-[10px] text-[#737373]">
                      <RelativeTime isoDate={n.timestamp} />
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Founder workspace menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              size="sm"
              className="h-9 gap-1.5 px-3.5"
              aria-label="Founder workspace menu"
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden md:inline text-xs font-bold">
                {currentUser ? currentUser.name.split(" ")[0] : "Founder"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>
              {currentUser ? currentUser.email : "Founder Workspace"}
            </DropdownMenuLabel>
            {!authToken ? (
              <DropdownMenuItem asChild>
                <Link href="/login">
                  <LogIn className="h-3.5 w-3.5 text-[#e0ef4a]" />
                  Sign In / Google OAuth
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={logout}>
                <LogOut className="h-3.5 w-3.5 text-rose-400" />
                Sign Out ({currentUser?.name.split(" ")[0] ?? "Session"})
              </DropdownMenuItem>
            )}
            {authToken && !demoMode && (
              <DropdownMenuPrimitive.Sub>
                <DropdownMenuPrimitive.SubTrigger className="relative flex cursor-pointer select-none items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#e5e5e5] outline-none transition-colors hover:bg-[#282828] hover:text-white focus:bg-[#282828] data-[state=open]:bg-[#282828]">
                  <RotateCcw className="h-3.5 w-3.5 text-[#e0ef4a]" />
                  Switch Workspace
                  <ChevronRight className="ml-auto h-3.5 w-3.5 text-[#888888]" />
                </DropdownMenuPrimitive.SubTrigger>
                <DropdownMenuPrimitive.Portal>
                  <DropdownMenuPrimitive.SubContent className="z-50 min-w-[220px] max-w-[min(20rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-[#2e2e2e] bg-[#191919] p-1.5 text-white shadow-xl focus:outline-none">
                    <DropdownMenuLabel>Choose startup workspace</DropdownMenuLabel>
                    {startupWorkspaces.map((workspace) => (
                      <DropdownMenuItem
                        key={workspace.id}
                        onClick={() => void switchStartupWorkspace(workspace.id)}
                        className="justify-between"
                      >
                        <span className="truncate">{workspace.name}</span>
                        {workspace.id === currentUser?.activeCompanyId && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#e0ef4a]" />
                        )}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    {startupWorkspaces.length < MAX_STARTUP_WORKSPACES ? (
                      <DropdownMenuItem asChild>
                        <Link href="/onboarding/new">
                          <Plus className="h-3.5 w-3.5 text-[#f67adf]" />
                          Add startup workspace ({startupWorkspaces.length}/{MAX_STARTUP_WORKSPACES})
                        </Link>
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem disabled>
                        {MAX_STARTUP_WORKSPACES}/{MAX_STARTUP_WORKSPACES} workspaces used
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuPrimitive.SubContent>
                </DropdownMenuPrimitive.Portal>
              </DropdownMenuPrimitive.Sub>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/">
                <Home className="h-3.5 w-3.5 text-[#f67adf]" />
                View Landing Page
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/company">
                <Sparkles className="h-3.5 w-3.5 text-[#e0ef4a]" />
                Company Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/onboarding">
                <FlaskConical className="h-3.5 w-3.5 text-[#fff4c4]" />
                Run Setup Onboarding
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Demo &amp; QA Controls</DropdownMenuLabel>
            <DropdownMenuItem onClick={resetToDemoWorkspace}>
              <RotateCcw className="h-3.5 w-3.5 text-[#e0ef4a]" />
              Restore Fieldline Ops Demo
            </DropdownMenuItem>
            {!emptyMode && (
              <DropdownMenuItem onClick={clearToEmptyWorkspace}>
                <Eraser className="h-3.5 w-3.5 text-[#ffb249]" />
                Preview Empty State Mode
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
