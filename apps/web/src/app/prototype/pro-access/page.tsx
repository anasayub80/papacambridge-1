import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { AccessDemo } from "@/components/pro/access-demo";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../pro/pro.css";

// Reviewer page: it exists only in the fixture environment (PC_FIXTURES=1); elsewhere it is a 404.
export const metadata: Metadata =
  process.env.PC_FIXTURES === "1"
    ? {
        title: "Pro access states (prototype)",
        description: "Prototype of PapaCambridge Pro exam-session passes: free, active, ending soon and expired, with sample dates.",
        robots: { index: false },
      }
    : { robots: { index: false } };

/**
 * Phase 1A.6B (exam-session passes since 1B.2): isolated access and expiry states. Not the learner dashboard and not real access:
 * sample passes from a fixed "today", no account, no entitlement checks.
 */
export default function ProAccessPrototypePage() {
  // Sample passes for reviewers: only in the fixture environment, so a default build drops this branch.
  if (process.env.PC_FIXTURES !== "1") notFound();
  return process.env.PC_FIXTURES === "1" ? (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "PapaCambridge Pro", href: routes.pro() }, { label: "Access states" }]}
        eyebrow="Prototype"
        title="Pro access and expiry"
        description="How a Pro exam-session pass looks while it runs, just before its last day and after it ends, and how a student chooses another session. Every pass here is a sample."
      />
      <AccessDemo />
      <PrototypeNote>
        Prototype: these access states are demonstrations, not real access. There is no account, payment or entitlement
        check; sessions and dates are samples, the &ldquo;ends soon&rdquo; notice (7 days) is a proposal, and buying while
        a pass runs is not decided.
      </PrototypeNote>
    </PageContainer>
  ) : null;
}
