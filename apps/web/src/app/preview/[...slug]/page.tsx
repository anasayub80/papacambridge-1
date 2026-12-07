"use client";

import { useBoard } from "@/context/board-provider";
import { isBoardSlug } from "@/data/boards";
import { getSubject } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Badge, buttonClasses } from "@papacambridge/ui";
import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";

function formatSlugPath(segments: string[]): string {
  return segments
    .map((s) => s.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()))
    .join(" / ");
}

function getPlannedPhase(segments: string[]): string {
  const first = segments[0] ?? "";
  if (first === "boards" || first === "resources" || first === "past-papers" || first === "papers") {
    return "Next public UI batch: past paper listings, resource pages and the PDF workspace (awaiting owner approval)";
  }
  if (first === "products" || first === "courses" || first === "pro" || first === "sign-in") {
    return "Later public UI batch: products, courses and Pro (awaiting owner approval)";
  }
  return "Upcoming public website UI batch (pending owner approval)";
}

/** /preview/boards/<board>/<qualification>/<subject>/… links back to the real subject page. */
function getSubjectHref(segments: string[]): string | null {
  const [first, board, qualification, subject] = segments;
  if (first !== "boards" || !isBoardSlug(board) || !qualification || !subject) return null;
  return getSubject(board, qualification, subject) ? routes.subject(board, qualification, subject) : null;
}

export default function PrototypePlaceholderPage() {
  const params = useParams<{ slug?: string[] }>();
  const slugParam = params.slug;
  const segments = Array.isArray(slugParam) ? slugParam : [];
  const boardFromPath =
    segments[0] === "boards" && isBoardSlug(segments[1]) ? segments[1] : null;
  const { board, setBoardSlug } = useBoard();

  // If navigating directly to /preview/boards/<boardSlug>/..., sync persisted board context
  useEffect(() => {
    if (boardFromPath) {
      setBoardSlug(boardFromPath);
    }
  }, [boardFromPath, setBoardSlug]);

  const title = segments.length > 0 ? formatSlugPath(segments) : "Prototype Destination";
  const plannedPhase = getPlannedPhase(segments);
  const subjectHref = getSubjectHref(segments);

  return (
    <section className="mx-auto max-w-[820px] px-4 sm:px-6 py-16 sm:py-24">
      <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Prototype Placeholder</Badge>
          <Badge tone="neutral">Active board preserved: {board.code}</Badge>
        </div>

        <div className="mt-5 flex items-start gap-3">
          <Compass className="mt-1 h-6 w-6 shrink-0 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h1 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.02em] text-text">
              {title}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-text-secondary">
              This page is a navigation placeholder for a later UI batch. Going back keeps your
              selected exam board (<strong>{board.code}</strong>) and colour theme.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-[var(--radius-md)] border border-border bg-sidebar p-4 text-[13px] space-y-1">
          <p className="font-semibold text-text">Scheduled delivery slice</p>
          <p className="text-text-secondary">{plannedPhase}</p>
          <p className="text-muted pt-1">
            Route path: <code className="font-mono text-text">/preview/{segments.join("/")}</code>
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {subjectHref ? (
            <Link href={subjectHref} className={buttonClasses({ variant: "accent", size: "md" })}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Back to subject</span>
            </Link>
          ) : null}
          <Link
            href="/"
            className={buttonClasses({ variant: subjectHref ? "outline" : "accent", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            <span>Back to homepage (keep {board.code})</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
