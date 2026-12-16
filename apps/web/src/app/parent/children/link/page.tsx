import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Link a child (S4, Phase 1D.3A): a request to the student's email or a code the student made. A
 * static segment, so it is matched before a child's link id. Sample service only: nothing is sent or
 * saved. Parent / Guardian prototype only; see app/parent/layout.tsx.
 */
const LinkChild =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/link-child").then((module) => module.LinkChild))
    : null;

export function generateMetadata(): Metadata {
  return LinkChild ? { title: "Link a child" } : {};
}

export default function ParentLinkChildPage() {
  if (!LinkChild) notFound();
  return <LinkChild />;
}
