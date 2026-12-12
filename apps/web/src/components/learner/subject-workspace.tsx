"use client";

import { studentBadges, toolBadges, type FeatureKey } from "@/data/learner-access";
import { contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import type { SyllabusVersion } from "@/data/syllabus";
import { updateProfile } from "@/lib/learner-state";
import { Menu, MenuItem } from "@papacambridge/ui/menu";
import { ArrowRight, Ellipsis, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLearner } from "./learner-context";
import { SUBJECT_DESTINATIONS, type SubjectDestination, type SubjectDestinationId } from "./nav-config";
import { PageHead, SampleFootnote } from "./parts";
import { ContinueTopic, TopicOverview } from "./topic-overview";

/** Where one destination opens for this subject, worked out on the server from the fixtures. */
export interface DestinationLink {
  /** The page it opens; absent when this subject has nothing for it yet. */
  readonly href?: string;
  /** Replaces the description when something else opens (e.g. the free topical past papers). */
  readonly detail?: string;
  /** The access rule behind the tag: the tool itself, or the alternative that opens instead. */
  readonly feature: FeatureKey;
}

export interface SubjectWorkspaceProps {
  readonly subjectKey: string;
  readonly publicHref: string;
  readonly links: Readonly<Record<SubjectDestinationId, DestinationLink>>;
  /** The subject's topic tree (the shared sample list until a board version is approved). */
  readonly syllabus: SyllabusVersion;
}

function Destination({ destination, link }: { destination: SubjectDestination; link: DestinationLink }) {
  const { accessState } = useLearner();
  const Icon = destination.icon;
  const tags = link.href ? studentBadges(toolBadges(link.feature, accessState)) : [];
  const body = (
    <>
      <Icon className="ldest__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <span className="ldest__text">
        <span className="ldest__title">
          {destination.label}
          {/* Hidden commas keep the link's name readable: "Past papers, Pro, Question papers…". */}
          {tags.map((tag) => (
            <span key={tag.label} className="tag" data-kind={tag.kind}>
              <span className="sr-only">,</span> {tag.label}
            </span>
          ))}
        </span>
        <span className="ldest__sub">
          <span className="sr-only">,</span> {link.href ? (link.detail ?? destination.description) : "Nothing for this subject yet"}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {link.href ? (
        <Link className="ldest" href={link.href}>
          {body}
          <ArrowRight className="ldest__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : (
        <div className="ldest ldest--off">{body}</div>
      )}
    </li>
  );
}

/**
 * Subject page (Phase 1B.1, topics in 1B.2, simplified in 1B.11D): the subject, where the student
 * left off, then eight study destinations before the topic list. Each destination groups tools that
 * keep their own pages and access rules (`SUBJECT_DESTINATIONS`); free tools carry no tag and
 * undecided tiers are not shown to students (owner decision, 10 Dec 2026).
 */
export function SubjectWorkspace({ subjectKey, publicHref, links, syllabus }: SubjectWorkspaceProps) {
  const { profile } = useLearner();
  const router = useRouter();
  const [announce, setAnnounce] = useState("");
  const subject = resolveSubject(subjectKey);
  if (!subject || !profile) return null;
  const mine = profile.subjects.includes(subjectKey);
  const label = subjectLabel(subject.subject);
  // The board shows in the sidebar; name it here only when this subject is from another one.
  const here = profile.board === subject.board && profile.qualification === subject.qualification.slug;
  const identity = [subject.subject.code, here ? null : contextLabel(subject.board, subject.qualification.slug), subject.subject.tiers].filter(Boolean).join(" · ");

  const setMine = (next: boolean) => {
    updateProfile(profile, {
      subjects: next ? [...profile.subjects.filter((k) => k !== subjectKey), subjectKey] : profile.subjects.filter((k) => k !== subjectKey),
    });
    setAnnounce(next ? `Added ${label} to My subjects.` : `Removed ${label} from My subjects.`);
  };

  return (
    <div className="lpage">
      <PageHead
        title={subject.subject.name}
        lede={identity || undefined}
        inline={mine}
        actions={
          <>
            {mine ? null : (
              <button type="button" className="btn btn--primary btn--md" onClick={() => setMine(true)}>
                <Plus width={18} height={18} strokeWidth={2} aria-hidden="true" />
                Add to My subjects
              </button>
            )}
            <Menu
              trigger={
                <button type="button" className="btn btn--neutral btn--md ldest-more" aria-label={`More options for ${label}`}>
                  <Ellipsis width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              }
            >
              {mine ? <MenuItem onClick={() => setMine(false)}>Remove from My subjects</MenuItem> : null}
              <MenuItem onClick={() => router.push(publicHref)}>Public subject page</MenuItem>
            </Menu>
          </>
        }
      >
        <p className="sr-only" role="status">
          {announce}
        </p>
      </PageHead>

      <ContinueTopic subject={subject} syllabus={syllabus} />

      <section className="lsec ldests-sec" aria-labelledby="subject-study">
        <h2 className="sr-only" id="subject-study">
          Study {label}
        </h2>
        <ul className="ldests">
          {SUBJECT_DESTINATIONS.map((destination) => (
            <Destination key={destination.id} destination={destination} link={links[destination.id]} />
          ))}
        </ul>
      </section>

      <TopicOverview subject={subject} syllabus={syllabus} />
      <SampleFootnote />
    </div>
  );
}
