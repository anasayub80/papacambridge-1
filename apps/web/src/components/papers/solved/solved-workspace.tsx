"use client";

import { useMedia } from "@/components/mcq/solver/use-solver-env";
import { HeadTag } from "@/components/workspace/head-tag";
import { formatVariantLabel, solvedSeriesLabel, type SolvedPaperDocument, type SolvedPaperSummary } from "@/lib/yearly-solved-papers/model";
import { ModalDialog } from "@papacambridge/ui";
import { Menu, MenuLinkItem, MenuSeparator } from "@papacambridge/ui/menu";
import { AlertTriangle, ArrowLeft, BookOpen, ChevronDown, ChevronLeft, ChevronRight, FileText, ListOrdered, MoreHorizontal, PencilLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { SolvedNavigator } from "./solved-navigator";
import { solvedPartDomId, solvedPartHeadingId, SolvedQuestionView } from "./solved-question";

/*
 * Full-window workspace for viewing an actual Yearly Solved Past Paper.
 * Mirrors `PaperAnswerWorkspace` (Solve Online) in layout, navigation, header, breakpoints and
 * tokens, displaying the supplied questions with their provided solutions directly underneath each
 * question instead of an answer-writing area.
 */

export interface SolvedPaperContext {
  readonly subjectLabel: string;
  readonly backHref: string;
  readonly backLabel: string;
  readonly listHref: string;
  readonly productHref: string;
  readonly readerHref: string | null;
  readonly solveOnlineHref: string;
  readonly prevPaper: SolvedPaperSummary | null;
  readonly nextPaper: SolvedPaperSummary | null;
}

export function SolvedPaperWorkspace({
  paper,
  ctx,
  partParam,
}: {
  paper: SolvedPaperDocument;
  ctx: SolvedPaperContext;
  partParam: string | null;
}) {
  const wide = useMedia("(min-width: 1061px)");
  const phone = useMedia("(max-width: 720px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const titleId = useId();
  const [navOpen, setNavOpen] = useState(false);
  const [activePartId, setActivePartId] = useState<string | null>(partParam);
  const jumped = useRef(false);

  const { meta, summary, questions, visuals, gaps } = paper;
  const series = solvedSeriesLabel(meta.session, meta.year);
  const variantLabel = formatVariantLabel(meta.variant_or_tier);
  const headerTitle = `${meta.subject} ${meta.syllabus_code}/${meta.component}`;
  const headerSub = `${summary.boardCode} ${summary.qualificationName} · ${series}${variantLabel ? ` · ${variantLabel}` : ""}`;

  const scrollToPart = (partId: string, smooth: boolean) => {
    setActivePartId(partId);
    requestAnimationFrame(() => {
      document.getElementById(solvedPartDomId(partId))?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
      document.getElementById(solvedPartHeadingId(partId))?.focus({ preventScroll: true });
    });
  };

  const goTo = (partId: string) => {
    setNavOpen(false);
    scrollToPart(partId, !reduced);
  };

  useEffect(() => {
    if (!partParam || jumped.current) return;
    if (!paper.parts.some((p) => p.id === partParam)) return;
    jumped.current = true;
    requestAnimationFrame(() => {
      document.getElementById(solvedPartDomId(partParam))?.scrollIntoView({ block: "start", behavior: "auto" });
      document.getElementById(solvedPartHeadingId(partParam))?.focus({ preventScroll: true });
    });
  }, [partParam, paper.parts]);

  const navigator = <SolvedNavigator paper={paper} activePartId={activePartId} onGo={goTo} />;

  const moreMenu = (
    <Menu
      trigger={
        <button type="button" className="ws-hbtn pa-more" aria-label="More options" title="More options">
          <MoreHorizontal width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      {phone ? (
        <MenuLinkItem href={ctx.solveOnlineHref}>
          <PencilLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>Solve online</span>
        </MenuLinkItem>
      ) : null}
      {phone && ctx.readerHref ? (
        <MenuLinkItem href={ctx.readerHref}>
          <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>Open past paper reader</span>
        </MenuLinkItem>
      ) : null}
      <MenuLinkItem href={ctx.listHref}>
        <BookOpen width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>All {meta.subject} solved papers</span>
      </MenuLinkItem>
      <MenuSeparator />
      <MenuLinkItem href={ctx.productHref}>
        <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>Product page</span>
      </MenuLinkItem>
    </Menu>
  );

  return (
    <div className="ws pa sp" data-wide={wide ? "" : undefined}>
      <header className="ws-head pa-head">
        <Link href={ctx.backHref} className="ws-back" aria-label={`Back to ${ctx.backLabel}`}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span className="ws-back__text">Back</span>
        </Link>
        {!wide ? (
          <button
            type="button"
            className="ws-ibtn ws-ibtn--line"
            aria-label="Questions in this paper"
            title="Questions"
            onClick={() => setNavOpen(true)}
          >
            <ListOrdered width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
        <div className="ws-head__title">
          <h1 id={titleId} tabIndex={-1}>
            {headerTitle}
            <HeadTag>Solved paper</HeadTag>
          </h1>
          <p>{headerSub}</p>
        </div>
        <p className="pa-total pc-tabular" aria-label={`Total marks: ${meta.total_marks}`}>
          <span aria-hidden="true">
            <b>{meta.total_marks}</b>
            <span className="pa-total__k"> marks</span>
          </span>
        </p>
        <div className="ws-head__actions">
          {!phone ? (
            <Link className="ws-hbtn pa-pdf" href={ctx.solveOnlineHref}>
              <PencilLine width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="pa-pdf__text">Solve online</span>
            </Link>
          ) : null}
          {!phone && ctx.readerHref ? (
            <a className="ws-hbtn pa-pdf" href={ctx.readerHref} target="_blank" rel="noopener">
              <FileText width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span className="pa-pdf__text">Past paper</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
          {moreMenu}
        </div>
      </header>

      <div className="ws-body pa-body">
        {wide ? (
          <nav className="pa-nav" aria-label="Questions in this paper">
            {navigator}
          </nav>
        ) : null}
        <main className="pa-main" aria-labelledby={titleId}>
          <div className="pa-col">
            <section className="pa-cover" aria-label="About this solved paper">
              <p className="pa-cover__kicker">
                {meta.board} · {meta.qualification}
              </p>
              <p className="pa-cover__facts">
                <span>
                  {meta.subject} {meta.syllabus_code}
                </span>
                <span>{series}</span>
                <span>Paper {meta.component}</span>
                {variantLabel ? <span>{variantLabel}</span> : null}
                <span>{meta.total_marks} marks</span>
                <span>
                  {summary.questionCount} {summary.questionCount === 1 ? "question" : "questions"}
                  {summary.partCount !== summary.questionCount ? ` (${summary.partCount} parts)` : ""}
                </span>
              </p>
              {meta.scope ? <p className="sp-cover__scope">{meta.scope}</p> : null}
              {meta.syllabus_version ? (
                <p className="pa-cover__note">Syllabus: {meta.syllabus_version}</p>
              ) : null}
            </section>

            {paper.referencePages?.length ? (
              <details className="sp-ref">
                <summary className="sp-ref__sum">
                  <span>
                    Reference material · Data, Formulae &amp; Insert ({paper.referencePages.length}{" "}
                    {paper.referencePages.length === 1 ? "page" : "pages"})
                  </span>
                  <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </summary>
                <div className="sp-ref__body">
                  {paper.referencePages.map((ref, idx) => (
                    <div key={ref.src} className="sp-qimg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ref.src}
                        width={ref.width}
                        height={ref.height}
                        alt={`Reference material page ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            {gaps.length > 0 ? (
              <section className="sp-gap" aria-label="Source content notice">
                <p className="sp-gap__head">
                  <AlertTriangle width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  <span>Source content note</span>
                </p>
                <ul className="sp-gap__list">
                  {gaps.map((gap, idx) => (
                    <li key={idx}>{gap.description}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="pa-paper">
              {questions.map((group) => (
                <SolvedQuestionView key={group.id} group={group} visuals={visuals} />
              ))}
            </div>

            <section className="pa-end" aria-labelledby={`${titleId}-end`}>
              <h2 id={`${titleId}-end`}>End of solved paper</h2>
              <p>
                {meta.subject} {meta.syllabus_code}/{meta.component} ({series}) · {summary.partCount}{" "}
                {summary.partCount === 1 ? "solved item" : "solved items"} · {meta.total_marks} marks.
              </p>
              <div className="pa-end__acts">
                {ctx.prevPaper ? (
                  <Link className="btn btn--neutral btn--md" href={ctx.prevPaper.href}>
                    <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    <span>{ctx.prevPaper.title}</span>
                  </Link>
                ) : null}
                {ctx.nextPaper ? (
                  <Link className="btn btn--primary btn--md" href={ctx.nextPaper.href}>
                    <span>{ctx.nextPaper.title}</span>
                    <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </Link>
                ) : null}
                <Link className="btn btn--neutral btn--md" href={ctx.listHref}>
                  All {meta.subject} solved papers
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>

      <ModalDialog
        open={navOpen && !wide}
        onOpenChange={setNavOpen}
        title="Questions in this paper"
        placement="drawer-left"
        className="pa-drawer"
      >
        <div className="pa-drawer__body">{navigator}</div>
      </ModalDialog>
    </div>
  );
}
