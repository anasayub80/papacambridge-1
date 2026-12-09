import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ContinueAttempts, YourPractice } from "@/components/mcq/hub-sections";
import { McqPicker } from "@/components/mcq/mcq-picker";
import { PaperRow } from "@/components/mcq/paper-row";
import { allMcqPapers, mcqSubjects, resolveMcqQuery } from "@/data/mcq/catalog";
import { routes } from "@/lib/routes";
import { ArrowUpRight, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Multiple-choice practice",
  description: "Solve sample multiple-choice papers online in practice or exam mode, free for everyone, with marks and a full review.",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Rendered per request so `?q=` (an exact paper identifier) arrives resolved. */
export default async function McqHubPage({ searchParams }: PageProps<"/mcq">) {
  const query = (first((await searchParams).q) ?? "").trim().slice(0, 80);
  const results = query ? resolveMcqQuery(query) : null;
  const subjects = mcqSubjects();
  const papers = allMcqPapers();

  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Multiple-choice practice" }]}
        eyebrow="Free for everyone · no daily limit"
        title="Multiple-choice practice"
        description="Solve whole multiple-choice papers online, in practice or exam mode, then review every answer. No account needed."
      >
        <div className="pg__search">
          <Form action={routes.mcq()} role="search" className="pg__search-form">
            <label htmlFor="mq-search" className="pg__label">
              Find a paper by its identifier
            </label>
            <div className="field">
              <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <input
                id="mq-search"
                name="q"
                type="search"
                required
                defaultValue={query}
                placeholder="e.g. 0625/22/M/J/25"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              <button type="submit" className="gx__submit">
                Find
              </button>
            </div>
          </Form>
        </div>
      </PageIntro>

      {results ? (
        <section className="pg__block" aria-labelledby="mq-results-heading">
          <h2 id="mq-results-heading" className="pg-h2">
            Results for &ldquo;{query}&rdquo;
          </h2>
          {results.length === 0 ? (
            <div className="state mq-state">
              <p className="state__title">No paper matches that identifier</p>
              <p>Try the form on the paper&rsquo;s cover, such as 0625/22/M/J/25, or choose a paper below.</p>
            </div>
          ) : (
            <ul className="mq-rows">
              {results.map((result, index) =>
                result.kind === "paper" ? (
                  <PaperRow key={result.meta.id} meta={result.meta} />
                ) : result.kind === "series" ? (
                  result.papers.map((meta) => <PaperRow key={`${index}-${meta.id}`} meta={meta} />)
                ) : (
                  <li key={`${index}-${result.identifier}`} className="mq-row mq-row--off">
                    <div className="mq-row__main">
                      <h3 className="mq-row__title">{result.identifier}</h3>
                      <p className="mq-row__meta">
                        {result.multipleChoice
                          ? "This paper's questions aren't prepared for online solving yet."
                          : "Not a multiple-choice paper, so it can't be solved here."}{" "}
                        You can still read it.
                      </p>
                    </div>
                    <div className="mq-row__acts">
                      <Link href={result.readerHref} className="btn btn--sm btn--neutral">
                        Open in the reader
                        <ArrowUpRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ),
              )}
            </ul>
          )}
        </section>
      ) : null}

      <ContinueAttempts />

      <McqPicker papers={papers} />

      <section className="pg__block" aria-labelledby="mq-subjects-heading">
        <h2 id="mq-subjects-heading" className="pg-h2">
          Subjects with prepared papers
        </h2>
        <ul className="cards cards--3 mq-cards">
          {subjects.map((item) => (
            <li key={item.key}>
              <Link href={routes.mcqSubject(item.subject.boardSlug, item.subject.qualificationSlug, item.subject.slug)} className="card-link">
                <span className="card-link__top">
                  <span className="card-link__title">
                    {item.subject.name} {item.subject.code}
                  </span>
                </span>
                <span className="card-link__name">
                  {item.boardCode} {item.qualificationName}
                </span>
                <span className="card-link__meta">
                  <span className="min-w-0 truncate">
                    {item.papers} papers · {Math.min(...item.years)}–{Math.max(...item.years)}
                  </span>
                  <ChevronRight className="card-link__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <YourPractice />

      <PrototypeNote>
        Prototype: every question is an original synthetic sample written for this design review, not
        a real exam question, and attempts stay in this browser tab only. Which papers can be solved
        online is decided per paper, never assumed from its number.
      </PrototypeNote>
    </PageContainer>
  );
}
