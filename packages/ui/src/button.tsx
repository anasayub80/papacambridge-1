"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant =
  | "accent"
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

/* Pill buttons: a solid accent primary, an outline secondary with accent text, neutral ghost. */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  accent:
    "bg-accent text-on-accent border border-transparent hover:bg-accent-hover hover:shadow-[var(--shadow-1)] active:bg-accent-active",
  primary:
    "bg-primary text-primary-ink border border-transparent hover:bg-primary-hover",
  secondary:
    "bg-secondary text-secondary-ink border border-transparent hover:bg-secondary-hover",
  outline:
    "bg-card text-accent-text border border-line hover:bg-accent-tint hover:border-accent-tint-2 hover:text-accent-deep-text",
  ghost:
    "bg-transparent text-text border border-transparent hover:bg-gray-100",
  /* Destructive confirmations only (archive, discard): danger text and tint, never a filled red button. */
  danger:
    "bg-[var(--danger-tint)] text-[var(--danger)] border border-[var(--danger)] hover:bg-[var(--danger-tint)] hover:brightness-95",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 text-[14px] leading-[22px] gap-1.5",
  md: "min-h-11 px-5 text-[16px] leading-6 gap-2",
  lg: "min-h-12 px-6 text-[16px] leading-6 gap-2",
};

export function buttonClasses({
  variant = "outline",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center rounded-full font-medium tracking-[0.2px] whitespace-nowrap select-none cursor-pointer",
    "transition-[background-color,border-color,color,box-shadow] duration-200",
    "disabled:cursor-not-allowed disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-text)] disabled:border-[var(--disabled-border)] disabled:shadow-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pending?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "outline",
  size = "md",
  pending = false,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "outline" | "ghost" | "accent";
  size?: "sm" | "md";
  children: ReactNode;
}

/* Round icon control: 40px circle with a hairline edge (outline) or bare (ghost). */
export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center shrink-0 select-none cursor-pointer rounded-full",
        "transition-[background-color,border-color,color] duration-200",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
        size === "sm" ? "h-9 w-9" : "h-10 w-10",
        variant === "outline" &&
          "bg-card text-text-2 border border-line hover:bg-accent-tint hover:border-accent-tint-2 hover:text-accent-deep-text",
        variant === "ghost" && "bg-transparent text-text hover:bg-gray-100",
        variant === "accent" && "bg-accent text-on-accent hover:bg-accent-hover",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
