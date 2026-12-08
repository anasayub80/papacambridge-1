import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { AccessDemo } from "@/components/pro/access-demo";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import "../../pro/pro.css";

export const metadata: Metadata = {
  title: "Pro access states (prototype)",
  description: "Prototype of PapaCambridge Pro access states: free, active, ending soon and expired, with sample dates.",
  robots: { index: false },
};

/**
 * Phase 1A.6B: isolated access and expiry states. Not the learner dashboard and not real access:
 * sample passes from a fixed "today", no account, no entitlement checks.
 */
export default function ProAccessPrototypePage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "PapaCambridge Pro", href: routes.pro() }, { label: "Access states" }]}
        eyebrow="Prototype"
        title="Pro access and expiry"
        description="How a fixed-period Pro pass could look while it runs, just before it ends and after it ends, and how a student would extend or buy again. Every pass here is a sample."
      />
      <AccessDemo />
      <PrototypeNote>
        Prototype: these access states are demonstrations, not real access. There is no account, payment or entitlement
        check; dates come from sample data, and the extension rule and the &ldquo;ends soon&rdquo; notice (7 days) are
        proposals.
      </PrototypeNote>
    </PageContainer>
  );
}
