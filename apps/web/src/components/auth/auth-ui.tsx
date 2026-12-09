"use client";

import { nextLabel, safeNextPath } from "@/lib/next-path";
import { CornerDownLeft, FlaskConical } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

/** How long the demo "submitting" state shows. Labelled as a demo; nothing is checked anywhere. */
export const AUTH_PENDING_MS = 700;

/** `?next=`, validated: a path on this site that is not an account screen. */
export function useNextPath(): string | null {
  return safeNextPath(useSearchParams().get("next"));
}

/** The centred account-screen layout: title, one line, then the panel. */
export function AuthLayout({ title, lede, children, titleId }: { title: string; lede?: ReactNode; children: ReactNode; titleId?: string }) {
  return (
    <div className="wrap auth">
      <div className="auth__card">
        <div className="auth__head">
          <h1 className="auth__h1" id={titleId} tabIndex={-1}>
            {title}
          </h1>
          {lede ? <p className="auth__lede">{lede}</p> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

/** "You'll return to checkout" when the screen was opened from somewhere with `?next=`. */
export function NextNotice({ next }: { next: string | null }) {
  if (!next) return null;
  return (
    <p className="auth__next">
      <CornerDownLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span>Afterwards you&rsquo;ll return to {nextLabel(next)}.</span>
    </p>
  );
}

/** The demo disclosure at the foot of every account screen. */
export function DemoNote({ children }: { children: ReactNode }) {
  return (
    <p className="auth__demo">
      <FlaskConical width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** "student@example.com" → "Student": a display name for a demo sign-in (nothing is looked up). */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local.split(/[._-]+/).filter(Boolean);
  const name = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return name.slice(0, 60) || "Demo student";
}
