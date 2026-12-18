import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { PRICING_PATH, STUDENT_PLANS } from "@/data/pricing";
import { routes } from "@/lib/routes";
import { BookOpenText, FileText, MonitorPlay, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About PapaCambridge",
  description: "What PapaCambridge is for and what this preview contains.",
  robots: { index: false, follow: false },
};

const PARTS = [
  {
    Icon: FileText,
    title: "Past papers",
    body: "Yearly and topical past papers by board, qualification and subject, with a reader for working through them.",
    href: routes.boards(),
    link: "Choose an exam board",
  },
  {
    Icon: BookOpenText,
    title: "Products",
    body: "Predicted, solved, topical and practice products, and revision notes, organised by subject.",
    href: routes.products(),
    link: "Browse products",
  },
  {
    Icon: MonitorPlay,
    title: "Courses",
    body: "Video courses for solving past papers and for revising quickly before an exam.",
    href: routes.courses(),
    link: "Explore courses",
  },
  {
    Icon: Sparkles,
    title: STUDENT_PLANS,
    body: "Go, Plus, Pro and Ultra: Student Plans for your exam board and level, each bought once, with no automatic renewal.",
    href: PRICING_PATH,
    link: `See ${STUDENT_PLANS}`,
  },
] as const;

/**
 * About (Phase 1A.7D): concise and limited to the confirmed direction (docs/PRODUCT.md). No
 * company history, team, numbers, partnerships or endorsements are stated, because none are
 * confirmed for this page.
 */
export default function AboutPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
        title="About PapaCambridge"
        description="PapaCambridge helps students prepare for exams across several exam boards, starting from the papers they will sit."
      />

      <section className="about__sec" aria-labelledby="about-what">
        <h2 className="pg-h2" id="about-what">
          What you&rsquo;ll find
        </h2>
        <ul className="points points--4 about__parts">
          {PARTS.map(({ Icon, title, body, href, link }) => (
            <li key={title} className="points__card">
              <Icon className="points__ic" width={24} height={24} strokeWidth={1.8} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{body}</p>
              <Link className="link-arrow" href={href}>
                {link}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="about__sec" aria-labelledby="about-how">
        <h2 className="pg-h2" id="about-how">
          How it works
        </h2>
        <ul className="about__list">
          <li>Browsing never needs an account. Choose your exam board once and PapaCambridge keeps it as you move around.</li>
          <li>Each Student Plan is a one-time purchase. It never renews or charges you on its own.</li>
          <li>We ask for as little personal information as a feature needs.</li>
        </ul>
      </section>

      <section className="about__sec" aria-labelledby="about-preview">
        <h2 className="pg-h2" id="about-preview">
          About this preview
        </h2>
        <p className="about__p">
          This is a design preview. The exam boards and subjects are real; papers, products, courses and amounts are sample
          data, accounts and checkout are demos, and nothing is sent or charged. Which boards and subjects launch, prices and policies are
          still being decided.
        </p>
        <div className="ph__ctas">
          <Link className="btn btn--primary" href={routes.help()}>
            Visit the help centre
          </Link>
          <Link className="btn btn--outline" href={routes.contact()}>
            Contact support
          </Link>
        </div>
      </section>

      <PrototypeNote>
        Prototype: company details, the legal entity and contact information aren&rsquo;t shown because they haven&rsquo;t
        been confirmed.
      </PrototypeNote>
    </PageContainer>
  );
}
