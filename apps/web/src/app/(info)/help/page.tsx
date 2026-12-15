import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ProFaq } from "@/components/pro/pro-faq";
import { HELP_CATEGORIES } from "@/data/help";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Help centre",
  description: "Answers about finding resources, the past paper viewer, products, courses, Student Plans, accounts and orders.",
  robots: { index: false, follow: false },
};

/**
 * Help centre (Phase 1A.7D), in the reference's FAQ pattern: topic pills, one accordion per topic,
 * and side cards. Answers are limited to what the preview does or the owner has confirmed; the
 * rest carry a "Not decided" tag.
 */
export default function HelpPage() {
  const openCount = HELP_CATEGORIES.reduce((sum, category) => sum + category.items.filter((item) => item.undecided).length, 0);
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Help centre" }]}
        title="Help centre"
        description="Answers about finding resources, reading papers, products, courses, Student Plans, your account and orders."
      >
        <nav className="hjump" aria-label="Help topics">
          {HELP_CATEGORIES.map((category) => (
            <a key={category.id} href={`#${category.id}`}>
              {category.title}
            </a>
          ))}
        </nav>
      </PageIntro>

      <div className="hgrid">
        <div className="hgrid__main">
          {HELP_CATEGORIES.map((category) => (
            <section key={category.id} id={category.id} className="hsec" aria-labelledby={`${category.id}-h`}>
              <div className="hsec__head">
                <h2 className="pg-h2" id={`${category.id}-h`}>
                  {category.title}
                </h2>
                <p>{category.summary}</p>
              </div>
              <ProFaq items={category.items} />
            </section>
          ))}
        </div>
        <aside className="hgrid__side" aria-label="More help">
          <div className="side-card">
            <h2>Still need help?</h2>
            <p>Send a question with the contact form. In this preview nothing is sent.</p>
            <Link className="btn btn--primary btn--md" href={routes.contact()}>
              Contact support
            </Link>
          </div>
          <div className="side-card">
            <h2>About these answers</h2>
            <p>
              Answers marked <span className="tag tag--amber">Not decided</span> depend on decisions that haven&rsquo;t
              been made yet ({openCount} of them). They&rsquo;ll be written once those decisions are made.
            </p>
            <Link className="link-arrow" href={routes.legal("terms")}>
              Draft policies
            </Link>
          </div>
        </aside>
      </div>

      <PrototypeNote>
        Prototype: answers describe this preview and the decisions made so far. Support hours, contact details and
        response times are not decided, so none are shown.
      </PrototypeNote>
    </PageContainer>
  );
}
