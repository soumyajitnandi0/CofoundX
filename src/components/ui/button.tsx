import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#f67adf] text-black hover:bg-[#c756b6] font-bold border border-transparent",
      accent:
        "bg-[#e0ef4a] text-black hover:bg-[#cddc39] font-bold border border-transparent",
      secondary:
        "bg-[#504bef] text-white hover:bg-[#302e90] font-bold border border-transparent",
      outline:
        "bg-[#282828] text-[#fff4c4] hover:bg-[#464646] border border-[#3a3a3a] font-semibold",
      ghost:
        "bg-transparent text-[#cccccc] hover:bg-[#282828] hover:text-white border border-transparent font-medium",
      danger:
        "bg-[#ff6b6b] text-black hover:bg-[#e55555] font-bold border border-transparent",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-3.5 text-xs gap-1.5 rounded-full",
      md: "h-10 px-5 text-xs sm:text-sm gap-2 rounded-full",
      lg: "h-11 px-6 text-sm gap-2 rounded-full",
      icon: "h-9 w-9 p-0 rounded-full justify-center",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f67adf] disabled:opacity-45 disabled:pointer-events-none cursor-pointer whitespace-nowrap",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
