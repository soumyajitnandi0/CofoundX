import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "demo"
  | "beta";

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-[#282828] text-[#e5e5e5] border-transparent",
  primary: "bg-[#504bef] text-white border-transparent",
  accent: "bg-[#f67adf] text-black border-transparent",
  success: "bg-[#e0ef4a] text-black border-transparent",
  warning: "bg-[#ffb249] text-black border-transparent",
  danger: "bg-[#ff6b6b] text-black border-transparent",
  demo: "bg-[#fff4c4] text-black border-transparent",
  beta: "bg-[#9f8b71] text-black border-transparent",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

export function Badge({
  className,
  variant = "neutral",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const dotColors: Record<BadgeVariant, string> = {
    neutral: "bg-[#a3a3a3]",
    primary: "bg-[#fff4c4]",
    accent: "bg-black",
    success: "bg-black",
    warning: "bg-black",
    danger: "bg-black",
    demo: "bg-black",
    beta: "bg-black",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-4 tracking-tight",
        VARIANT_STYLES[variant],
        className
      )}
      {...props}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotColors[variant])} />}
      {children}
    </span>
  );
}

export function DemoDataBadge({ label = "Demo Data" }: { label?: string }) {
  return (
    <Badge variant="demo" title="Seeded illustrative sample data for prototype demonstration">
      {label}
    </Badge>
  );
}
