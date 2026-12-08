import type { Qualification, Subject } from "@/data/curriculum";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export interface SubjectIndexSection {
  readonly qualification: Qualification;
  readonly subjects: readonly Subject[];
}

/**
 * A board's subjects by qualification, each linking to one resource page (its syllabus or its
 * notes). Jump links to each qualification come first when there is more than one.
 */
export function BoardSubjectIndex({
  sections,
  href,
  meta,
}: {
  sections: readonly SubjectIndexSection[];
  href: (subject: Subject) => string;
  meta: (subject: Subject) => string | null;
}) {
  return (
    <>
      {sections.length > 1 ? (
        <nav className="pg__switch" aria-label="Jump to a qualification">
          <ul>
            {sections.map(({ qualification }) => (
              <li key={qualification.slug}>
                <a className="pill-link" href={`#q-${qualification.slug}`}>
                  {qualification.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {sections.map(({ qualification, subjects }) => (
        <section
          key={qualification.slug}
          id={`q-${qualification.slug}`}
          className="pg__block sidx"
          aria-labelledby={`q-${qualification.slug}-h`}
        >
          <h2 id={`q-${qualification.slug}-h`} className="pg-h2">
            {qualification.name} <small>{subjects.length}</small>
          </h2>
          <ul className="cards cards--4">
            {subjects.map((subject) => {
              const detail = meta(subject);
              return (
                <li key={subject.slug}>
                  <Link href={href(subject)} className="card-link card-link--compact">
                    <span className="min-w-0 flex-1">
                      <span className="card-link__title block">{subject.name}</span>
                      {detail ? <span className="card-link__sub pc-tabular">{detail}</span> : null}
                    </span>
                    <ChevronRight className="card-link__go shrink-0" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
