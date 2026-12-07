import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "accent" | "secondary" | "green" | "outline";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-raised text-text-secondary border-border",
  accent: "bg-accent-soft text-accent-soft-ink border-accent-border",
  secondary: "bg-secondary-soft text-secondary-soft-ink border-secondary-border",
  green: "bg-brand-green-soft text-brand-green-soft-ink border-brand-green-border",
  outline: "bg-transparent text-text-secondary border-border",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

export function Badge({
  tone = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-[12px] font-medium leading-5 whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
