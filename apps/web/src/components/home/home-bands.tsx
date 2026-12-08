"use client";

import { useBoard } from "@/context/board-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { routes } from "@/lib/routes";
import { ArrowRight, Check, ChevronRight, GraduationCap } from "lucide-react";
import Link from "next/link";
import { CourseShowcase } from "./course-showcase";
import { ThemeArt } from "./theme-art";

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

/* ---------- Courses ---------- */

export function CoursesBand() {
  return (
    <section className="band band--soft" id="courses" aria-labelledby="courses-heading">
      <div className="wrap">
        <div className="chead reveal">
          <div className="chead__copy">
            <h2 id="courses-heading" className="h-section">
              Explore our courses
            </h2>
            <p className="h-sub">Video courses that work through past papers, or recap a whole syllabus before the exam.</p>
            <p className="chead__note">
              <span className="tag tag--amber">Sample</span>
              <span>The courses shown are illustrative examples, not live courses.</span>
            </p>
          </div>
          <Link className="link-arrow chead__all" href="/preview/courses">
            <span>View all courses</span>
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <CourseShowcase />
    </section>
  );
}

/* ---------- Pro ---------- */

// Only confirmed Pro rules (docs/PRODUCT.md §2). Tools, boards, durations and price are undecided.
const PRO_BENEFITS = [
  "One-time payment for a fixed access period",
  "Your access end date is always visible",
  "Nothing renews automatically; extend or buy again only if you choose",
] as const;

/** Pro artwork: the laptop illustration with a sample access card that shows the end date. */
function ProVisual() {
  return (
    <figure className="pro-art">
      <div className="pro-art__plate">
        <ThemeArt name="proLaptop" className="pro-art__img" />
        <div className="pro-art__card" aria-hidden="true">
          <span className="pro-art__tags">
            <span className="tag tag--navy">Pro access</span>
            <span className="tag tag--amber">Sample</span>
          </span>
          <b>Access until 14 June</b>
          <span>Fixed period · No automatic renewal</span>
          <span className="pro-art__meter">
            <i />
          </span>
        </div>
      </div>
      <figcaption>Sample preview: the access end date stays in view.</figcaption>
    </figure>
  );
}

export function ProBand() {
  return (
    <section className="band" id="pro" aria-labelledby="pro-heading">
      <div className="wrap">
        <div className="split">
          <div className="split__copy reveal">
            <p className="eyebrow">PapaCambridge Pro</p>
            <h2 id="pro-heading">Pro for a fixed period. No automatic renewal.</h2>
            <p>
              A one-time pass, not a subscription: it ends on the date shown and never renews by itself. Which study
              tools and boards Pro covers is still being decided.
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
            <ProVisual />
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
