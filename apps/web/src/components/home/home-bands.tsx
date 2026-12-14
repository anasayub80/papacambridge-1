"use client";

import { useBoard } from "@/context/board-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { routes } from "@/lib/routes";
import { ArrowRight, Check, ChevronRight, GraduationCap } from "lucide-react";
import Link from "next/link";
import { CourseShowcase } from "./course-showcase";
import { PRICING_PATH, STUDENT_PLANS, priceLabel } from "@/data/pricing";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { ProVisual } from "./pro-visual";

/** In-page anchors, in page order. */
const SECTIONS = [
  { id: "exam-boards", label: "Exam boards" },
  { id: "resources", label: "Study resources" },
  { id: "study-packs", label: "Products" },
  { id: "courses", label: "Courses" },
  { id: "pro", label: STUDENT_PLANS },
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
          <Link className="link-arrow chead__all" href={routes.courses()}>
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

export function ProBand() {
  return (
    <section className="band" id="pro" aria-labelledby="pro-heading">
      <div className="wrap">
        <div className="split">
          <div className="split__copy reveal">
            <p className="eyebrow">{STUDENT_PLANS}</p>
            <h2 id="pro-heading">One payment. No automatic renewal.</h2>
            <p>
              Four {STUDENT_PLANS} for your exam board and level: Go is free with an account, and Plus, Pro and
              Ultra are one-time payments, not subscriptions. Choose your level first, then the plan:
            </p>
            <ul className="checks">
              {STUDENT_PLAN_TIERS.map((tier) => (
                <li key={tier.id}>
                  <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                  <span>
                    {tier.name}
                    {tier.price.amount !== null ? ` · ${priceLabel(tier.price)}` : ""}
                    {tier.predicted === "includes-one"
                      ? ": includes Predicted Papers in one variant"
                      : tier.predicted === "add-on"
                        ? ": Predicted Papers as an add-on"
                        : ": free with a PapaCambridge account"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="sample-note">
              Past papers, the reader and the MCQ solver stay free. No plan can be bought in this preview yet.
            </p>
            <div className="ph__ctas">
              <Link className="btn btn--primary" href={PRICING_PATH}>
                Explore {STUDENT_PLANS}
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
  const { selectedBoardSlug } = useBoard();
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
                  {item.slug === selectedBoardSlug ? <span className="tag tag--accent">Your board</span> : null}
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
