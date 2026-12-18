import { FreeFeatureCards } from "@/components/discovery/free-feature-cards";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free features",
  description: "Past papers, multiple-choice practice and flashcards on PapaCambridge, without a Student Plan.",
};

/**
 * Free Features (owner, 18 Dec 2026): what More › Features › Free Features opens. The list comes from
 * the approved free classification (`data/free-features.ts`); Premium Features is the plans page's
 * comparison table.
 */
export default function FreeFeaturesPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Free features" }]}
        title="Free features"
        description="What you can use on PapaCambridge without a Student Plan."
      />
      <section className="pg__block" aria-labelledby="free-features-heading">
        <h2 id="free-features-heading" className="sr-only">
          Free features
        </h2>
        <FreeFeatureCards />
      </section>
      <PrototypeNote>Prototype: the papers, questions and flashcards behind these links are sample data.</PrototypeNote>
    </PageContainer>
  );
}
