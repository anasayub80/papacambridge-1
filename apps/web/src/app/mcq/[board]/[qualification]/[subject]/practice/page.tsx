import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { PracticeSet, type PracticeSetKind } from "@/components/mcq/practice-set";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { mcqTopicNames } from "@/data/mcq/topics";
import { safeReturnPath } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = PageProps<"/mcq/[board]/[qualification]/[subject]/practice">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const clean = (value: string | undefined, max = 160) => (value && value.length <= max && /^[\w./#-]+$/.test(value) ? value : null);

export const metadata: Metadata = { title: "Practice set · multiple-choice practice" };

export default async function McqPracticePage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const query = await searchParams;
  if (!isBoardSlug(b)) notFound();
  const qualification = getQualification(b, q);
  const subject = getSubject(b, q, s);
  if (!qualification || !subject) notFound();
  const papers = mcqPapersForSubject(subject);
  if (!papers.length) notFound();
  const board = getBoardBySlug(b);
  const key = subjectKey(b, q, s);
  const names = mcqTopicNames(subject);
  const subjectLabel = `${subject.name} ${subject.code ?? ""}`.trim();
  const set = first(query.set);

  let kind: PracticeSetKind;
  let heading: string;
  let lede: string;
  if (set === "topic") {
    const topicId = clean(first(query.topic));
    const subtopicId = clean(first(query.sub));
    if (!topicId || !names[topicId] || (subtopicId && (!names[subtopicId] || !subtopicId.startsWith(`${topicId}.`)))) notFound();
    const topicName = subtopicId ? `${names[topicId]}: ${names[subtopicId]}` : names[topicId]!;
    kind = { set: "topic", topicId, subtopicId, topicName };
    heading = topicName;
    lede = `Up to 20 questions on this topic from ${subjectLabel}'s prepared papers.`;
  } else if (set === "mistakes") {
    const paperId = clean(first(query.paper));
    const topicId = clean(first(query.topic));
    const attemptId = clean(first(query.attempt), 40);
    const paper = paperId ? papers.find((p) => p.id === paperId) : null;
    const parts = [paper?.identifier, topicId ? names[topicId] : null].filter(Boolean);
    kind = { set: "mistakes", paperId: paper ? paperId : null, topicId: topicId && names[topicId] ? topicId : null, attemptId, label: parts.length ? parts.join(" · ") : subjectLabel };
    heading = "Practise your mistakes";
    lede = `Questions you got wrong${parts.length ? ` (${parts.join(", ")})` : ` in ${subjectLabel}`}. Each stays here until you answer it correctly in two later attempts in a row.`;
  } else if (set === "saved") {
    kind = { set: "saved" };
    heading = "Practise saved questions";
    lede = `The ${subjectLabel} questions you saved while solving.`;
  } else {
    notFound();
  }

  const first2 = papers[0]!;
  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Multiple-choice practice", href: routes.mcq() },
          { label: subjectLabel, href: routes.mcqSubject(b, q, s) },
          { label: heading },
        ]}
        eyebrow={`${board.code} ${qualification.name} · ${subjectLabel}`}
        title={heading}
        description={lede}
      />
      <PracticeSet
        kind={kind}
        subjectKey={key}
        board={b}
        qualification={q}
        subject={s}
        subjectLabel={subjectLabel}
        paperIds={papers.map((p) => p.id)}
        minutesPerQuestion={first2.minutes / first2.questionCount}
        from={safeReturnPath(first(query.from))}
      />
      <PrototypeNote>
        Prototype: every question is original synthetic sample content, and sets are made from the
        prepared sample papers only.
      </PrototypeNote>
    </PageContainer>
  );
}
