"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function PinwheelMark({
  className = "h-8 w-8",
  color = "#f67adf",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {[0, 51.4, 102.8, 154.2, 205.7, 257.1, 308.5].map((deg, idx) => (
        <g key={idx} transform={`rotate(${deg} 50 50)`}>
          <path
            d="M50 50 C54 28, 70 14, 58 6 C46 -1, 38 18, 46 46 Z"
            fill={color}
          />
        </g>
      ))}
      <circle cx="50" cy="50" r="10" fill={color} />
    </svg>
  );
}

export function CompoundPillButton({
  href,
  onClick,
  label,
  pillBg = "bg-[#464646]",
  pillText = "text-[#fff4c4]",
  circleBg = "bg-[#504bef]",
  circleText = "text-white",
  size = "md",
  className,
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  pillBg?: string;
  pillText?: string;
  circleBg?: string;
  circleText?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const inner = (
    <span className={cn("group inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-bold uppercase tracking-wide transition-transform duration-150 group-hover:scale-[1.02]",
          size === "lg" ? "h-16 px-8 text-base" : "h-12 px-6 text-sm",
          pillBg,
          pillText
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full transition-transform duration-150 group-hover:translate-x-1",
          size === "lg" ? "h-16 w-16" : "h-12 w-12",
          circleBg,
          circleText
        )}
      >
        <ArrowRight className={size === "lg" ? "h-6 w-6" : "h-5 w-5"} />
      </span>
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f67adf] rounded-full"
      >
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f67adf] rounded-full"
    >
      {inner}
    </button>
  );
}

export function MarqueeStrip({
  phrases = ["PLAN SMARTER", "CONTEXT FIRST", "EVIDENCE DRIVEN"],
}: {
  phrases?: string[];
}) {
  const repeated = [...phrases, ...phrases, ...phrases, ...phrases];

  return (
    <div className="w-full overflow-hidden py-4 select-none" aria-hidden="true">
      <div className="animate-marquee items-center gap-8">
        {repeated.map((phrase, idx) => (
          <div key={idx} className="flex items-center gap-8 shrink-0">
            <span className="text-5xl sm:text-7xl lg:text-[110px] font-black uppercase tracking-tight leading-[0.85] text-[#282828]">
              {phrase}
            </span>
            <PinwheelMark
              className="h-10 w-10 sm:h-14 sm:w-14 lg:h-20 lg:w-20 animate-spin-slow"
              color="#f67adf"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
