"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils/cn";

export function ToastViewport() {
  const { toasts, dismissToast } = useWorkspace();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const iconMap = {
          default: <Info className="h-4 w-4 text-[#f67adf]" />,
          success: <CheckCircle2 className="h-4 w-4 text-[#e0ef4a]" />,
          warning: <AlertTriangle className="h-4 w-4 text-[#ffb249]" />,
          error: <XCircle className="h-4 w-4 text-[#ff6b6b]" />,
        };
        const borderMap = {
          default: "border-[#333333]",
          success: "border-[#e0ef4a]/40",
          warning: "border-[#ffb249]/40",
          error: "border-[#ff6b6b]/40",
        };
        const variant = toast.variant ?? "default";

        return (
          <div
            key={toast.id}
            className={cn(
              "animate-message-in flex items-start gap-3 rounded-2xl border bg-[#191919] p-4 text-white",
              borderMap[variant]
            )}
          >
            <div className="mt-0.5 shrink-0">{iconMap[variant]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-4 text-[#a3a3a3]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 text-[#888888] hover:bg-[#282828] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
