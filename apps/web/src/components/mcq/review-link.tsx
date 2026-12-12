"use client";

import { isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { mcqReviewHref, type McqReviewKind } from "@/lib/mcq-review";
import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * `mcqReviewHref` for the current demo account. The server and the first client render use
 * the public page, so markup agrees; the link updates once the account is read.
 */
export function useMcqReviewHref(kind: McqReviewKind, subjectKey?: string | null): string {
  const signedIn = isSignedIn(useDemoAccount());
  return mcqReviewHref(kind, signedIn, subjectKey);
}

export function McqReviewLink({ kind, subjectKey, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { kind: McqReviewKind; subjectKey?: string | null }) {
  return <Link {...props} href={useMcqReviewHref(kind, subjectKey)} />;
}
