import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams } from "@/lib/plan-checkout";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
// The student's demo checkout and confirmation parts (`.cko`, `.ocf`, `.plines`).
import "../../../../../(focus)/focus.css";

/*
 * The demo checkout for a Student Plan a guardian buys for a linked child (Phase 1D.3C, G25). The
 * plan choice comes from the URL and is read and priced here, on the server, exactly as the student's
 * plan checkout reads it (`planCheckoutFromParams` with `planAddonOffer`, which prices with
 * `planQuote`), so the same choice costs the same. The child is the path's link id, never part of the
 * choice. The portal then checks the link and the beneficiary in the browser; in production the
 * server would decide both (BLUEPRINT §6). Nothing is charged or granted. Parent / Guardian prototype
 * only; see app/parent/layout.tsx.
 */
const ParentPlanCheckout =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/plan-checkout").then((module) => module.ParentPlanCheckout))
    : null;

/** The link id from the address; a malformed one is simply an unknown link. */
function linkIdFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * The plan choice's own keys, for "Change plan or add-ons" (back to the plans, at the review step). `answers` holds
 * the paper variants since the plans flow's 17 Dec 2026 change; without it the review asked for them again (1D.7 PQA-017).
 */
const CHOICE_KEYS = ["plan", "subject", "answers", "variants", "includes", "products"] as const;

export function generateMetadata(): Metadata {
  return ParentPlanCheckout ? { title: "Checkout", robots: { index: false, follow: false } } : {};
}

export default async function ParentPlanCheckoutPage({ params, searchParams }: { params: Promise<{ child: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!ParentPlanCheckout) notFound();
  const [{ child }, search] = await Promise.all([params, searchParams]);
  const read = (key: string) => {
    const value = search[key];
    return typeof value === "string" ? value : null;
  };
  const result = planCheckoutFromParams({ get: read }, planAddonOffer);
  const change = new URLSearchParams();
  for (const key of CHOICE_KEYS) {
    const value = read(key);
    if (value && value.length <= 9000) change.set(key, value);
  }
  change.set("step", "review");
  return <ParentPlanCheckout linkId={linkIdFrom(child)} result={result} changeQuery={change.toString()} />;
}
