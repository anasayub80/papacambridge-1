"use client";

import { createContext, useContext, type ReactNode } from "react";

/*
 * The feature landing page each Student Plan benefit opens (feature landing pages brief, 19 Dec 2026,
 * Phase 6), handed down by the public plans page (`benefitPageLinks()` in the feature registry, worked
 * out on the server). A context, not an import of the registry: the plan cards and checkout parts are
 * shared with the guardian checkout, which may load no learner modules (parent-boundary.test.ts), and
 * which links nothing away from a purchase. Without the provider every name stays text.
 */
const BenefitLinks = createContext<Readonly<Record<string, string>>>({});

export function BenefitLinksProvider({ links, children }: { links: Readonly<Record<string, string>>; children: ReactNode }) {
  return <BenefitLinks.Provider value={links}>{children}</BenefitLinks.Provider>;
}

/** The landing page a benefit's name opens here, or null. */
export function useBenefitLink(name: string): string | null {
  return useContext(BenefitLinks)[name] ?? null;
}
