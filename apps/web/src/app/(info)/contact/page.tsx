import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ContactForm } from "@/components/support/contact-form";
import { HELP_CATEGORIES } from "@/data/help";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact support",
  description: "Prototype contact form. Nothing is sent.",
  robots: { index: false, follow: false },
};

/**
 * Contact support (Phase 1A.7D): the form prototype beside quick links into the help centre. The page
 * reads `?topic=` itself and renders the form on the server, so the form is in the HTML: a static page
 * with a client-only form painted an empty placeholder and then moved the side panel down (QA-11).
 */
export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const { topic } = await searchParams;
  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Help centre", href: routes.help() },
          { label: "Contact support" },
        ]}
        title="Contact support"
        description="Ask a question about PapaCambridge. Many answers are already in the help centre."
      />
      <div className="hgrid">
        <div className="hgrid__main">
          <ContactForm initialTopic={typeof topic === "string" ? topic : null} />
        </div>
        <aside className="hgrid__side" aria-label="Before you write">
          <div className="side-card">
            <h2>Quick answers</h2>
            <ul className="side-card__links">
              {HELP_CATEGORIES.map((category) => (
                <li key={category.id}>
                  <Link href={routes.help(category.id)}>{category.title}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="side-card">
            <h2>
              Other ways to reach us <span className="tag tag--amber">Not decided</span>
            </h2>
            <p>A support email address, live chat, opening hours and reply times haven&rsquo;t been decided, so none are listed.</p>
          </div>
        </aside>
      </div>
      <PrototypeNote>
        Prototype: this form checks what you type in your browser and sends nothing. There are no attachments and no
        real support inbox yet.
      </PrototypeNote>
    </PageContainer>
  );
}
