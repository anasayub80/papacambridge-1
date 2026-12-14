import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { McqResults, type ResultsContext } from "@/components/mcq/results";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { mcqSubjectRule } from "@/data/mcq/registry";
import { mcqTopicNames } from "@/data/mcq/topics";
import { mcqVideosForSubject } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = PageProps<"/mcq/[board]/[qualification]/[subject]/results">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const TITLE_ID = "mcq-results-title";

export const metadata: Metadata = {
  title: "Your results · multiple-choice practice",
  robots: { index: false },
};

/** Results of one submitted attempt. The attempt lives in this browser tab, so the body is client-side. */
export default async function McqResultsPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const attempt = first((await searchParams).attempt);
  if (!isBoardSlug(b)) notFound();
  const qualification = getQualification(b, q);
  const subject = getSubject(b, q, s);
  if (!qualification || !subject) notFound();
  const key = subjectKey(b, q, s);
  const papers = mcqPapersForSubject(subject);
  if (!mcqSubjectRule(key) || !papers.length) notFound();
  const subjectLabel = `${subject.name} ${subject.code ?? ""}`.trim();

  const ctx: ResultsContext = {
    board: b,
    qualification: q,
    subject: s,
    subjectKey: key,
    subjectLabel,
    topicNames: mcqTopicNames(subject),
    paperSlugs: Object.fromEntries(papers.map((paper) => [paper.id, paper.paperSlug])),
    videos: mcqVideosForSubject(key),
  };

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Multiple-choice practice", href: routes.mcq() },
          { label: subjectLabel, href: routes.mcqSubject(b, q, s) },
          { label: "Results" },
        ]}
        eyebrow={`${getBoardBySlug(b).code} ${qualification.name} · ${subjectLabel}`}
        title="Your results"
        titleId={TITLE_ID}
      />
      <McqResults ctx={ctx} attemptId={attempt && /^[a-z0-9]{4,40}$/.test(attempt) ? attempt : null} titleId={TITLE_ID} />
      <PrototypeNote>
        Prototype: synthetic sample questions, marked in this browser. Results are kept in this tab only and are not a
        prediction of real exam performance.
      </PrototypeNote>
    </PageContainer>
  );
}
