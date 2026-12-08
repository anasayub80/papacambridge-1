import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "accent" | "secondary" | "green" | "outline";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-gray-100 text-text-2",
  accent: "bg-accent-tint text-accent-soft-ink",
  secondary: "bg-secondary-soft text-secondary-soft-ink",
  green: "bg-green-tint text-green",
  outline: "bg-transparent text-text-2 shadow-[inset_0_0_0_1px_var(--line)]",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

/** Small status label (pill, 12px, weight 500). Pair colour with words, never colour alone. */
export function Badge({ tone = "neutral", className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[12px] font-medium leading-[18px] whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
