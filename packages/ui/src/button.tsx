"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant =
  | "accent"
  | "primary"
  | "secondary"
  | "outline"
  | "ghost";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  accent:
    "bg-accent text-accent-ink border border-transparent hover:bg-accent-hover active:bg-accent-active",
  primary:
    "bg-primary text-primary-ink border border-transparent hover:bg-primary-hover active:opacity-90",
  secondary:
    "bg-secondary text-secondary-ink border border-transparent hover:bg-secondary-hover active:bg-secondary-active",
  outline:
    "bg-surface text-text border border-border hover:bg-hover hover:border-border-strong active:bg-selected",
  ghost:
    "bg-transparent text-text border border-transparent hover:bg-hover active:bg-selected",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px] gap-1.5 rounded-[var(--radius-sm)]",
  md: "h-10 px-4 text-[14px] gap-2 rounded-[var(--radius-sm)]",
  lg: "h-11 px-5 text-[15px] gap-2 rounded-[var(--radius-md)]",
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
    "inline-flex items-center justify-center font-medium whitespace-nowrap select-none cursor-pointer",
    "transition-[background-color,border-color,color,transform] duration-[var(--motion-fast)] ease-[var(--ease)]",
    "disabled:cursor-not-allowed disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-text)] disabled:border-[var(--disabled-border)]",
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
        "inline-flex items-center justify-center shrink-0 select-none cursor-pointer rounded-[var(--radius-sm)]",
        "transition-[background-color,border-color,color] duration-[var(--motion-fast)] ease-[var(--ease)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
        size === "sm" ? "h-9 w-9" : "h-10 w-10 min-h-[40px] min-w-[40px]",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
