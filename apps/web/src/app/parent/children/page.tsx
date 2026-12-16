import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Children (S5, Phase 1D.3A): every link by state. Parent / Guardian prototype only; see app/parent/layout.tsx. */
const ChildrenPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/children-page").then((module) => module.ChildrenPage))
    : null;

export function generateMetadata(): Metadata {
  return ChildrenPage ? { title: "Children" } : {};
}

export default function ParentChildrenPage() {
  if (!ChildrenPage) notFound();
  return <ChildrenPage />;
}
