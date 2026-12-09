import { LEGAL_DOCS, PREVIEW_STORAGE, getLegalDoc } from "@/data/legal";
import { routes } from "@/lib/routes";
import { FileWarning } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ doc: doc.id }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const doc = getLegalDoc((await params).doc);
  return {
    title: doc ? `${doc.title} (draft)` : "Policy",
    description: doc?.summary,
    robots: { index: false, follow: false },
  };
}

/**
 * Draft policy layout (Phase 1A.7D), adapted from the reference's legal page: heading, a contents
 * list beside numbered sections, and links to the other notices. Clearly marked as a draft that is
 * not in force; the cookie notice lists what the preview really stores.
 */
export default async function LegalPage({ params }: PageProps<"/legal/[doc]">) {
  const doc = getLegalDoc((await params).doc);
  if (!doc) notFound();

  return (
    <article className="legal">
      <header className="wrap legal__head">
        <p className="eyebrow">Policies</p>
        <h1>{doc.title}</h1>
        <p className="legal__summary">{doc.summary}</p>
        <div className="legal__draft" role="note">
          <FileWarning width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
          <p>
            <b>Draft layout, not in force.</b> This page hasn&rsquo;t been written or reviewed by a lawyer. Sections marked
            &ldquo;Awaiting review&rdquo; have no wording yet. Not published; no effective date.
          </p>
        </div>
      </header>
      <div className="wrap legal__grid">
        <nav aria-label="On this page" className="legal__toc">
          <p className="legal__tochead">On this page</p>
          <ol>
            {doc.sections.map((section, index) => (
              <li key={section.heading}>
                <a href={`#s${index + 1}`}>{section.heading}</a>
              </li>
            ))}
          </ol>
          <div className="legal__other">
            <p className="legal__tochead">Other notices</p>
            {LEGAL_DOCS.filter((other) => other.id !== doc.id).map((other) => (
              <Link key={other.id} href={routes.legal(other.id)}>
                {other.title}
              </Link>
            ))}
          </div>
        </nav>
        <div className="legal__body">
          {doc.sections.map((section, index) => (
            <section key={section.heading} id={`s${index + 1}`} aria-labelledby={`s${index + 1}-title`}>
              <h2 id={`s${index + 1}-title`}>
                <span>{index + 1}.</span> {section.heading}
                {section.pending ? <span className="tag tag--amber legal__tag">Awaiting review</span> : null}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.list ? (
                <ul>
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
              {doc.id === "cookies" && section.heading === "What is stored" ? <StorageTable /> : null}
              {doc.id === "privacy" && section.heading === "What this preview stores" ? (
                <p>
                  <Link href={routes.legal("cookies")}>See everything this preview stores</Link>
                </p>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}

function StorageTable() {
  return (
    <div className="legal__table" role="region" aria-label="Items this preview stores" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Purpose</th>
            <th scope="col">Where</th>
            <th scope="col">How long</th>
          </tr>
        </thead>
        <tbody>
          {PREVIEW_STORAGE.map((entry) => (
            <tr key={entry.key}>
              <th scope="row">
                <code>{entry.key}</code>
              </th>
              <td>{entry.purpose}</td>
              <td>{entry.where}</td>
              <td>{entry.lasts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
