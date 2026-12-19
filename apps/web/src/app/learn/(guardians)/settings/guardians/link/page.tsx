import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/** Link with a code (Phase 1B.12B, T8). Parent / Guardian prototype only; see ../page.tsx for the production check. */
const LinkCodePage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/account/guardians/link-code").then((module) => module.LinkCodePage))
    : null;

export function generateMetadata(): Metadata {
  return LinkCodePage ? { title: "Link with a code" } : NOT_FOUND_METADATA;
}

export default function GuardianLinkRoute() {
  if (!LinkCodePage) notFound();
  return <LinkCodePage />;
}
