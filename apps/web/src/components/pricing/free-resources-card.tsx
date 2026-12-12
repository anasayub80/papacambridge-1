"use client";

import { useBoardHomeHref } from "@/context/board-provider";
import { routes } from "@/lib/routes";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/*
 * The featured card under the pricing headline, adapted from the reference's introductory card (the
 * featured plan card's accent border, copy and actions beside a tinted media panel). PapaCambridge has
 * no free trial, so it points to the free resources that exist today: past papers (the same place as
 * the header's Yearly Past Papers, for the student's board) and the MCQ solver, which is free for
 * everyone with no sign-in.
 */
export function FreeResourcesCard() {
  const papersHref = useBoardHomeHref();
  return (
    <article className="prc-free" aria-labelledby="prc-free-title">
      <div className="prc-free__slide">
        <div className="prc-free__copy">
          <span className="prc-card__badge">Free resources</span>
          <h2 id="prc-free-title">Start preparing for free</h2>
          <p>
            Explore past papers, practise multiple-choice questions and discover study resources before choosing your
            Student Plan.
          </p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={papersHref}>
              Explore past papers
            </Link>
            <Link className="prc-link" href={routes.mcq()}>
              Try MCQ practice
              <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
          <p className="prc-free__spec">Past papers and MCQ practice are free, with no Student Plan or account needed.</p>
        </div>
        <div className="prc-free__media" aria-hidden="true">
          <FreeArt />
        </div>
      </div>
    </article>
  );
}

/** One closed textbook seen from the spine, in a fixed print colour (the study-pack covers' palette). */
function Book({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  const mid = y + h / 2 - 3;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={fill} stroke="var(--cover-edge)" strokeWidth="1" />
      <rect x={x + 4} y={y} width="4" height={h} fill="var(--cover-spine)" />
      <rect x={x + 16} y={mid} width={w * 0.32} height="6" rx="3" fill="var(--cover-ink)" opacity=".85" />
      <rect x={x + 22 + w * 0.32} y={mid} width={w * 0.12} height="6" rx="3" fill="var(--cover-ink)" opacity=".45" />
      <rect x={x + w - 14} y={y + 3} width="10" height={h - 6} rx="2" fill="var(--cover-pages)" />
    </g>
  );
}

/**
 * A study desk: a stack of textbooks, a past paper with a worked line, a pencil and a calculator. Drawn
 * from theme tokens so it follows the theme; the books use the study-pack covers' print colours. An
 * illustration, not a product screen: no real questions, answers or marks.
 */
function FreeArt() {
  return (
    <svg width="100%" height="100%" viewBox="-8 -6 336 252" fill="none" aria-hidden="true" focusable="false">
      {/* The past paper, slightly turned */}
      <g transform="rotate(5 206 106)">
        <rect x="140" y="18" width="132" height="176" rx="10" fill="var(--card)" stroke="var(--line)" strokeWidth="1.5" />
        <text x="156" y="46" fill="var(--text)" fontSize="13" fontWeight="700">
          Past paper
        </text>
        <rect x="156" y="54" width="60" height="5" rx="2.5" fill="var(--line)" />
        {[80, 112].map((cy, index) => (
          <g key={cy}>
            <circle cx="163" cy={cy} r="8" fill="var(--accent-tint)" stroke="var(--accent-tint-2)" />
            <text x="163" y={cy + 3.5} fill="var(--accent-deep-text)" fontSize="9.5" fontWeight="700" textAnchor="middle">
              {index + 1}
            </text>
          </g>
        ))}
        <rect x="178" y="74" width="62" height="5" rx="2.5" fill="var(--line)" />
        <rect x="178" y="84" width="46" height="5" rx="2.5" fill="var(--line)" />
        <text x="178" y="116" fill="var(--accent)" fontSize="12" fontStyle="italic" fontWeight="600">
          y = mx + c
        </text>
        <rect x="178" y="123" width="52" height="5" rx="2.5" fill="var(--line)" />
        <rect x="178" y="140" width="60" height="5" rx="2.5" fill="var(--line)" />
        <rect x="178" y="150" width="40" height="5" rx="2.5" fill="var(--line)" />
      </g>
      {/* The desk */}
      <rect x="10" y="218" width="300" height="3" rx="1.5" fill="var(--line)" />
      {/* A stack of textbooks */}
      <Book x={22} y={190} w={178} h={28} fill="var(--cover-solved)" />
      <Book x={34} y={164} w={158} h={26} fill="var(--cover-topical)" />
      <Book x={18} y={140} w={166} h={24} fill="var(--cover-predicted)" />
      {/* A pencil resting on the books */}
      <g transform="rotate(-6 108 126)">
        <rect x="38" y="120" width="12" height="12" rx="3" fill="var(--cover-notes)" stroke="var(--cover-edge)" />
        <rect x="50" y="120" width="9" height="12" fill="var(--cover-compiled)" />
        <rect x="59" y="120" width="104" height="12" fill="var(--cover-practice)" />
        <rect x="59" y="124.5" width="104" height="3" fill="var(--cover-ink)" opacity=".25" />
        <path d="M163 120l16 6-16 6z" fill="var(--cover-notes)" />
        <path d="M173 123.75l6 2.25-6 2.25z" fill="var(--cover-solved)" />
      </g>
      {/* A calculator */}
      <g>
        <rect x="236" y="134" width="62" height="84" rx="10" fill="var(--cover-compiled)" stroke="var(--cover-edge)" />
        <rect x="244" y="143" width="46" height="18" rx="4" fill="var(--cover-notes)" />
        <text x="285" y="156" fill="var(--cover-solved)" fontSize="10" fontWeight="700" textAnchor="end">
          3.14
        </text>
        {[168, 181, 194, 207].flatMap((ky, row) =>
          [244, 260, 276].map((kx, col) => (
            <rect
              key={`${kx}-${ky}`}
              x={kx}
              y={ky}
              width="14"
              height="9"
              rx="2.5"
              fill={row === 3 && col === 2 ? "var(--accent)" : "var(--cover-ink)"}
              opacity={row === 3 && col === 2 ? 1 : 0.22}
            />
          )),
        )}
      </g>
    </svg>
  );
}
