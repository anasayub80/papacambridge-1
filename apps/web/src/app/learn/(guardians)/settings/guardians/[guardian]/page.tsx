import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * One parent or guardian (Phase 1B.12B). The id is opaque ("lk-…"); the static `link` and `requests`
 * segments are matched first. Whether the link is this account's is decided in the page (tab state),
 * and an unknown, ended or foreign one shows "not available". Parent / Guardian prototype only; see
 * ../page.tsx for the production check.
 */
const GuardianPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/account/guardians/guardian-page").then((module) => module.GuardianPage))
    : null;

/** The id from the address; a malformed one is simply an unknown id. */
function idFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateMetadata(): Metadata {
  // A neutral title: the page can't know whether this tab's account has the link.
  return GuardianPage ? { title: "Parent or guardian" } : NOT_FOUND_METADATA;
}

export default async function GuardianRoute({ params }: { params: Promise<{ guardian: string }> }) {
  const { guardian } = await params;
  if (!GuardianPage) notFound();
  return <GuardianPage linkId={idFrom(guardian)} />;
}
