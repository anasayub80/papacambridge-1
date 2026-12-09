"use client";

import { returnLabel, safeReturnPath } from "@/lib/pro-links";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * The study page that sent the student here (`?from=`), if it is one of this site's study pages.
 * Read after hydration, so the static page's markup never depends on it.
 */
export function useReturnPath(): string | null {
  return useSyncExternalStore(
    noopSubscribe,
    () => safeReturnPath(new URLSearchParams(window.location.search).get("from")),
    () => null,
  );
}

/** "Back to your paper": returns the student to the exact page they came from. */
export function ReturnToStudy({ className = "pro-return" }: { className?: string }) {
  const path = useReturnPath();
  if (!path) return null;
  return (
    <Link href={path} className={className}>
      <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <span>{returnLabel(path)}</span>
    </Link>
  );
}
