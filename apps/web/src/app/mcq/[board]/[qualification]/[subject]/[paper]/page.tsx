import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { learnerCrumbs } from "@/components/learner/nav-config";
import { PaperStart } from "@/components/mcq/start-panel";
import type { BoardSlug } from "@/data/boards";
import { findMcqPaper } from "@/data/mcq/catalog";
import { resolveSubject, subjectLabel } from "@/data/learner";
import { mcqPaperDetail, mcqPaperName } from "@/data/mcq/registry";
import { getPastPapers, paperHeading, seriesLabel } from "@/data/past-papers";
import { safeReturnPath } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/mcq/[board]/[qualification]/[subject]/[paper]">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, paper } = await params;
  const found = findMcqPaper(board, qualification, subject, paper);
  if (!found) return NOT_FOUND_METADATA;
  if (found.status === "unsupported") return { title: `${found.paper.identifier ?? paper} · not prepared for online solving` };
  const { meta } = found;
  return {
    title: `${meta.identifier} · ${meta.subjectName} ${meta.code} multiple choice`,
    description: `Solve ${meta.identifier} online in practice or exam mode: ${meta.questionCount} questions, ${meta.minutes} minutes. Synthetic sample.`,
  };
}

type Crumb = { readonly label: string; readonly href?: string };

/**
 * Opened from the learner area (`from` is a /learn path), the trail leads back there instead of
 * the public MCQ pages (1B.11F): "My subjects / Physics 0625 / MCQ practice / the paper".
 */
function crumbsFor(from: string | null, publicTrail: readonly Crumb[], paper: string): Crumb[] {
  if (!from?.startsWith("/learn")) return [...publicTrail, { label: paper }];
  const trail = learnerCrumbs(from, {
    subject: (key) => {
      const found = resolveSubject(key);
      return found ? subjectLabel(found.subject) : null;
    },
  });
  return [...trail.slice(0, -1).map(({ label, href }) => ({ label, href })), { label: trail.at(-1)!.label, href: from }, { label: paper }];
}

export default async function McqPaperPage({ params, searchParams }: Props) {
  const { board, qualification, subject, paper } = await params;
  const from = safeReturnPath(first((await searchParams).from));
  const found = findMcqPaper(board, qualification, subject, paper);
  if (!found) notFound();

  if (found.status === "unsupported") {
    const { subject: s, paper: p, group } = found;
    const collection = getPastPapers(s);
    const name = collection ? paperHeading(collection, p) : p.slug;
    return (
      <PageContainer>
        <PageIntro
          crumbs={crumbsFor(
            from,
            [
              { label: "Home", href: "/" },
              { label: "Multiple-choice practice", href: routes.mcq() },
              { label: `${s.name} ${s.code ?? ""}`.trim(), href: routes.mcqSubject(s.boardSlug, s.qualificationSlug, s.slug) },
            ],
            p.identifier ?? name,
          )}
          eyebrow={`${seriesLabel(group)}`}
          title={p.identifier ?? name}
          description={
            found.multipleChoice
              ? "This multiple-choice paper isn't prepared for online solving yet."
              : "This isn't a multiple-choice paper, so it can't be solved here."
          }
        />
        <div className="state mq-state">
          <p className="state__title">Read it in the reader instead</p>
          <p>The question paper and mark scheme open in the reader, where you can annotate them.</p>
          <div className="ph__ctas">
            <Link href={found.readerHref} className="btn btn--md btn--outline">
              Open in the reader
            </Link>
            <Link href={from?.startsWith("/learn") ? from : routes.mcqSubject(s.boardSlug, s.qualificationSlug, s.slug)} className="btn btn--md btn--neutral">
              Papers you can solve
            </Link>
          </div>
        </div>
        <PrototypeNote />
      </PageContainer>
    );
  }

  const { meta } = found;
  return (
    <PageContainer>
      <PageIntro
        crumbs={crumbsFor(
          from,
          [
            { label: "Home", href: "/" },
            { label: "Multiple-choice practice", href: routes.mcq() },
            { label: `${meta.subjectName} ${meta.code}`.trim(), href: routes.mcqSubject(meta.board as BoardSlug, meta.qualification, meta.subject) },
          ],
          meta.identifier,
        )}
        eyebrow={`${meta.boardCode} ${meta.qualificationName} · ${meta.subjectName} ${meta.code}`}
        title={meta.identifier}
        description={`${mcqPaperName(meta)} · ${mcqPaperDetail(meta)}`}
      />
      <PaperStart meta={meta} from={from} />
      <PrototypeNote>
        Prototype: a synthetic sample. The questions are original practice content attached to a sample
        past paper, not the real paper&rsquo;s questions, and the timing is a sample.
      </PrototypeNote>
    </PageContainer>
  );
}
