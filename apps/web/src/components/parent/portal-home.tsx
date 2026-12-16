"use client";

import type { ChildLink, ChildRecord, ShareCategory } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { ArrowRight, RotateCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FirstTime, Notices } from "./entry-screens";
import { childHref, portalTitle, PORTAL_NAME } from "./nav-config";
import { attentionCount, latestMock, scoreText } from "./overview-model";
import { useParentUi, useSectionStatus } from "./parent-context";
import { PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle, WhatYouSee } from "./parts";

/** A child's week in three facts, each from a category the student shares (G21) or "not shared". */
function GlanceFigures({ record, hidden }: { record: ChildRecord | null; hidden: ReadonlySet<ShareCategory> }) {
  if (!record) return <p className="gd-kid__facts">{hidden.has("days") ? "Study days not shared" : "No study recorded yet."}</p>;
  const days = record.week.studied.length;
  const mock = latestMock(record);
  const attention = attentionCount(record);
  const mockScore = mock ? (mock.answerKey ? `${scoreText(mock.answerKey)} · answer key` : mock.selfMarked ? `${scoreText(mock.selfMarked)} · self-marked` : null) : null;
  return (
    <ul className="gd-kid__facts">
      <li>{hidden.has("days") ? "Study days not shared" : days === 0 ? "No study this week" : `${days} ${days === 1 ? "day" : "days"} with study this week`}</li>
      <li>{hidden.has("results") ? "Results not shared" : mock && mockScore ? `Latest mock: ${mock.subject} ${mock.code} ${mock.title.replace(/ mock$/, "")}, ${mockScore}` : "No mocks yet"}</li>
      <li>{hidden.has("practice") ? "Practice not shared" : attention ? `${attention} ${attention === 1 ? "topic" : "topics"} may need attention` : "No topics flagged for attention"}</li>
    </ul>
  );
}

const NONE_HIDDEN: ReadonlySet<ShareCategory> = new Set();

/** One child's row: name and context at once, their figures loading (and failing) on their own. */
function ChildRow({ child, record, hidden, failsInPreview }: { child: ChildLink; record: ChildRecord | null; hidden: ReadonlySet<ShareCategory>; failsInPreview: boolean }) {
  const { status, retry } = useSectionStatus(failsInPreview);
  const nameId = `gd-kid-${child.id}`;
  return (
    <li className="gd-kid">
      <div className="gd-kid__main">
        <h2 className="gd-kid__name" id={nameId}>
          <Link className="gd-kid__link" href={childHref(child.id)}>
            {child.name}
          </Link>
        </h2>
        <p className="gd-kid__ctx">
          {child.board} · {child.level} · {child.subjects.length ? `${child.subjects.length} ${child.subjects.length === 1 ? "subject" : "subjects"}` : "No subjects yet"}
        </p>
        {status === "loading" ? (
          <SectionSkeleton rows={1} label={`${child.name}’s summary`} />
        ) : status === "error" ? (
          <div className="gd-kid__fail" role="alert">
            <span>{child.name}’s summary didn’t load.</span>
            <button type="button" className="btn btn--outline btn--sm gd-kid__retry" onClick={retry}>
              <RotateCw width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : (
          <GlanceFigures record={record} hidden={hidden} />
        )}
      </div>
      <span className="gd-kid__open" aria-hidden="true">
        Overview
        <ArrowRight width={18} height={18} strokeWidth={2} />
      </span>
    </li>
  );
}

/** S6: two or more linked children, one row each (1D.1 §8). */
function ChildrenAtAGlance() {
  const { view, childAccess } = useParentUi();
  usePortalTitle(portalTitle("Your children"));
  return (
    <div className="gd-glance">
      <Notices />
      <PageHead
        eyebrow={PORTAL_NAME}
        title="Your children"
        lede={view.asOf ? `This week ends ${formatDay(view.asOf)}. Open a child to see their overview.` : undefined}
        tags={<SampleTag>Sample data</SampleTag>}
      />
      <ul className="gd-kids" aria-label="Linked children">
        {view.linked.map((child, index) => {
          const access = childAccess(child.id);
          const ready = access.status === "ready" ? access : null;
          return <ChildRow key={child.id} child={child} record={ready?.record ?? null} hidden={ready?.hidden ?? NONE_HIDDEN} failsInPreview={index === 1} />;
        })}
      </ul>
      <details className="gd-more">
        <summary>What you can see</summary>
        <WhatYouSee headingLevel={3} />
      </details>
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/**
 * The portal home (1D.1 §7): no linked children → first-time (S3); one → that child's overview;
 * two or more → children at a glance (S6). Signed out, the shell shows the entry (S1) instead.
 */
export function PortalHome() {
  const { view } = useParentUi();
  const router = useRouter();
  const only = view.status === "signed-in" && view.linked.length === 1 ? view.linked[0]!.id : null;
  useEffect(() => {
    if (only) router.replace(childHref(only));
  }, [only, router]);

  if (view.status === "loading" || only) {
    return (
      <div className="gd-glance" aria-busy="true">
        <PageHead eyebrow={PORTAL_NAME} title="Your children" />
        <SectionSkeleton rows={2} label="your children" />
      </div>
    );
  }
  if (view.linked.length === 0) return <FirstTime />;
  return <ChildrenAtAGlance />;
}
