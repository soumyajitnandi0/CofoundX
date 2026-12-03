import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-2xl border border-[#333333] bg-[#111111] px-3.5 py-2 text-sm text-white placeholder:text-[#737373] transition-colors focus:border-[#f67adf] focus:outline-none focus:ring-2 focus:ring-[#f67adf]/25 disabled:cursor-not-allowed disabled:bg-[#1a1a1a] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[90px] w-full rounded-2xl border border-[#333333] bg-[#111111] px-3.5 py-2.5 text-sm text-white placeholder:text-[#737373] transition-colors focus:border-[#f67adf] focus:outline-none focus:ring-2 focus:ring-[#f67adf]/25 disabled:cursor-not-allowed disabled:bg-[#1a1a1a] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  optional,
  hint,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="text-xs font-semibold text-[#e5e5e5]"
        >
          {label}
        </label>
        {optional && (
          <span className="text-[11px] text-[#888888]">Optional</span>
        )}
      </div>
      {children}
      {error ? (
        <p className="text-xs text-[#ff6b6b]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-[#a3a3a3]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className,
  ariaLabel = "Search",
}: SearchInputProps) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="rounded-full pl-10 pr-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#888888] hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
