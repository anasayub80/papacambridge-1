"use client";

import { useBoard } from "@/context/board-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { SYNTHETIC_COURSES } from "@/data/synthetic-catalog";
import { routes } from "@/lib/routes";
import { ArrowRight, Check, ChevronRight, GraduationCap, PlayCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PREVIEW_INFO, ProductPreview, type PreviewName } from "./product-preview";

/** In-page anchors, in page order. */
const SECTIONS = [
  { id: "exam-boards", label: "Exam boards" },
  { id: "resources", label: "Study resources" },
  { id: "study-packs", label: "Study packs" },
  { id: "courses", label: "Courses" },
  { id: "pro", label: "PapaCambridge Pro" },
  { id: "get-started", label: "Get started" },
] as const;

export function JumpNav() {
  return (
    <nav className="fx-jump" aria-label="Sections on this page">
      <div className="wrap">
        <p className="fx-jump__label">Jump to</p>
        <ul>
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a className="pill-link" href={`#${s.id}`}>
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/** A sample screen in a window frame, with a caption that says it is a sample. */
function Framed({ preview, caption }: { preview: PreviewName; caption?: string }) {
  return (
    <figure className="framed">
      <div className="framed__win">
        <ProductPreview name={preview} />
      </div>
      <figcaption>Sample preview: {caption ?? PREVIEW_INFO[preview].caption.toLowerCase()}</figcaption>
    </figure>
  );
}

function Split({
  id,
  eyebrow,
  title,
  body,
  media,
  reverse,
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  body: ReactNode;
  media: ReactNode;
  reverse?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`split${reverse ? " split--rev" : ""}`} id={id}>
      <div className="split__copy reveal">
        <p className="eyebrow">{eyebrow}</p>
        <h3 className="split__h">{title}</h3>
        <p>{body}</p>
        {children}
      </div>
      <div className="split__media reveal d1">{media}</div>
    </div>
  );
}

/* ---------- Courses ---------- */

export function CoursesBand() {
  return (
    <section className="band band--soft" id="courses" aria-labelledby="courses-heading">
      <div className="wrap">
        <div className="shead reveal">
          <p className="eyebrow shead__eyebrow">Courses</p>
          <h2 id="courses-heading" className="h-section">
            Past-paper solving &amp; crash courses
          </h2>
          <p className="h-sub">Focused video lessons built around past exam papers and key syllabus topics.</p>
        </div>

        <ul className="points points--3" aria-label="Sample courses">
          {SYNTHETIC_COURSES.map((course, i) => (
            <li key={course.id} className={`reveal${i === 1 ? " d1" : i === 2 ? " d2" : ""}`}>
              <Link className="points__card" href={course.href}>
                <span className="points__ic">
                  <PlayCircle width={32} height={32} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="points__tags">
                  <span className={`tag ${course.category === "Crash Course" ? "tag--navy" : "tag--accent"}`}>
                    {course.category}
                  </span>
                  <span className="tag tag--amber">Sample</span>
                </span>
                <h3>{course.title}</h3>
                <p>
                  {course.boardCode} {course.qualification} · {course.summary}
                </p>
                <span className="u-link">View course preview</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="fx-splits">
          <Split
            eyebrow="Past-paper solving"
            title="Past papers, worked through question by question."
            body="Each lesson takes one past-paper question and shows the working and the mark-scheme method behind it."
            media={<Framed preview="course" />}
          >
            <div className="ph__ctas">
              <Link className="btn btn--outline" href="/preview/courses/past-paper-solving">
                Past-paper solving courses
              </Link>
            </div>
          </Split>
          <Split
            reverse
            eyebrow="Crash courses"
            title="A whole syllabus, in one structured track."
            body="Short lessons that pair the core ideas of a syllabus with the exam questions that test them."
            media={<Framed preview="compare" />}
          >
            <div className="ph__ctas">
              <Link className="btn btn--outline" href="/preview/courses/crash-courses">
                Crash courses
              </Link>
            </div>
          </Split>
        </div>

        <p className="band__more reveal">
          <Link className="link-arrow" href="/preview/courses">
            <span>Browse all courses</span>
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ---------- Pro ---------- */

// Only confirmed Pro rules (docs/PRODUCT.md §2). Tools, boards, durations and price are undecided.
const PRO_BENEFITS = [
  "One-time payment for a fixed access period",
  "Expiry date always visible, and nothing renews automatically",
  "Extend or buy again manually, only when you choose",
] as const;

export function ProBand() {
  return (
    <section className="band" id="pro" aria-labelledby="pro-heading">
      <div className="wrap">
        <div className="split">
          <div className="split__copy reveal">
            <p className="eyebrow">PapaCambridge Pro</p>
            <h2 id="pro-heading">Faster paper practice. Zero surprise renewals.</h2>
            <p>
              A one-time pass for a fixed period, not a subscription. Which study tools and boards Pro covers is still
              being decided, and the workspace shown is a design preview.
            </p>
            <ul className="checks">
              {PRO_BENEFITS.map((point) => (
                <li key={point}>
                  <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="ph__ctas">
              <Link className="btn btn--primary" href="/preview/pro">
                Explore PapaCambridge Pro
                <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="split__media reveal d1">
            <Framed preview="pro" caption="the access end date stays in view" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Closing: copy and buttons left, the eight boards as divided rows right ---------- */

export function ClosingSection() {
  const { boardSlug } = useBoard();
  return (
    <section className="band" id="get-started" aria-labelledby="get-started-heading">
      <div className="wrap">
        <div className="runs__grid reveal">
          <div className="runs__copy">
            <p className="eyebrow">Get started</p>
            <h2 id="get-started-heading">Start with your exam board.</h2>
            <p>
              Pick a board to see its qualifications and subjects, or search by subject name or syllabus code.
            </p>
            <div className="ph__ctas">
              <Link className="btn btn--primary" href={routes.boards()}>
                Browse exam boards
                <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
              <Link className="btn btn--outline" href={routes.search()}>
                Search subjects
              </Link>
            </div>
          </div>
          <ul className="runs__list" aria-label="Exam boards">
            {EXAM_BOARDS.map((item) => (
              <li key={item.slug}>
                <Link className="runs__row" href={routes.board(item.slug)}>
                  <GraduationCap className="runs__ic" width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                  <span className="runs__txt">
                    <b>
                      {item.code}
                      <span className="sr-only">, {item.name}</span>
                    </b>
                    <small>{item.qualifications.join(" · ")}</small>
                  </span>
                  {item.slug === boardSlug ? <span className="tag tag--accent">Your board</span> : null}
                  <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
