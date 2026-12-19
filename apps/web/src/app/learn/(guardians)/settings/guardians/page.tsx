import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Parents and guardians (Phase 1B.12B, SG1–SG2): the student's side of linking, in Account settings.
 * Built only with the Parent / Guardian prototype: a default production build folds the literal check
 * below away and answers 404 here, as it does for /parent (unless built with PC_PARENT_PROTOTYPE=1).
 */
const GuardiansPage =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/account/guardians/guardians-page").then((module) => module.GuardiansPage))
    : null;

export function generateMetadata(): Metadata {
  return GuardiansPage ? { title: "Parents and guardians" } : NOT_FOUND_METADATA;
}

export default function GuardiansRoute() {
  if (!GuardiansPage) notFound();
  return <GuardiansPage />;
}
