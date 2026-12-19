import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Review one request (Phase 1B.12B, T5). The id is opaque ("rq-…"); whether it is this account's is
 * decided in the page (tab state), and an unknown one shows "not available". Parent / Guardian
 * prototype only; see ../../page.tsx for the production check.
 */
const RequestReview =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/account/guardians/request-review").then((module) => module.RequestReview))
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
  // A neutral title: the page can't know whether this tab's account has the request.
  return RequestReview ? { title: "Review a request" } : NOT_FOUND_METADATA;
}

export default async function GuardianRequestRoute({ params }: { params: Promise<{ request: string }> }) {
  const { request } = await params;
  if (!RequestReview) notFound();
  return <RequestReview requestId={idFrom(request)} />;
}
