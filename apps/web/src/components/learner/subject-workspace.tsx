"use client";

import { TOOL_RULES, toolBadges, type LearnerToolId } from "@/data/learner-access";
import { contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import type { SyllabusVersion } from "@/data/syllabus";
import { updateProfile } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { ArrowRight, Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLearner } from "./learner-context";
import { SUBJECT_TOOL_GROUPS } from "./nav-config";
import { PageHead, SampleFootnote } from "./parts";
import { ContinueTopic, TopicOverview } from "./topic-overview";

/** What a tool can open for this subject today, worked out on the server from the fixtures. */
export interface ToolLink {
  /** The existing page for this subject, when the tool is built and the subject has it. */
  readonly href?: string;
  /** For a planned tool: something related that exists today. */
  readonly related?: { readonly label: string; readonly href: string };
  /** Built, but this subject has nothing for it (e.g. no crash course yet). */
  readonly none?: string;
}

export interface SubjectWorkspaceProps {
  readonly subjectKey: string;
  readonly codeTerm: string;
  readonly publicHref: string;
  readonly tools: Readonly<Partial<Record<LearnerToolId, ToolLink>>>;
  /** The subject's topic tree (the shared sample list until a board version is approved). */
  readonly syllabus: SyllabusVersion;
}

/**
 * Subject workspace (Phase 1B.1, extended in 1B.2): the subject's facts, Continue studying, its
 * topics with sample progress (each opens the topic workspace), and the study tools grouped as
 * Study, Practice and Improve from one configuration, with their Free and Pro labels. Built tools
 * open their existing pages; planned tools say so and offer what exists today.
 */
export function SubjectWorkspace({ subjectKey, codeTerm, publicHref, tools, syllabus }: SubjectWorkspaceProps) {
  const { profile, accessState } = useLearner();
  const [announce, setAnnounce] = useState("");
  const subject = resolveSubject(subjectKey);
  if (!subject || !profile) return null;
  const mine = profile.subjects.includes(subjectKey);

  return (
    <div className="lpage">
      <nav aria-label="Breadcrumb" className="lcrumbs">
        <ol>
          <li>
            <Link href={routes.learnSubjects()}>My subjects</Link>
          </li>
          <li aria-current="page">{subjectLabel(subject.subject)}</li>
        </ol>
      </nav>
      <PageHead
        title={subject.subject.name}
        eyebrow={contextLabel(subject.board, subject.qualification.slug)}
        actions={
          <>
            <button
              type="button"
              className={`btn btn--md ${mine ? "btn--neutral" : "btn--primary"}`}
              aria-pressed={mine}
              onClick={() => {
                updateProfile(profile, {
                  subjects: mine ? profile.subjects.filter((k) => k !== subjectKey) : [...profile.subjects, subjectKey],
                });
                setAnnounce(mine ? `Removed ${subjectLabel(subject.subject)} from My subjects.` : `Added ${subjectLabel(subject.subject)} to My subjects.`);
              }}
            >
              {mine ? <Check width={18} height={18} strokeWidth={2} aria-hidden="true" /> : <Plus width={18} height={18} strokeWidth={2} aria-hidden="true" />}
              {mine ? "In My subjects" : "Add to My subjects"}
            </button>
            <Link className="btn btn--neutral btn--md" href={publicHref}>
              Public subject page
            </Link>
          </>
        }
      >
        <dl className="lfacts">
          <div>
            <dt>Board</dt>
            <dd>{subject.boardCode}</dd>
          </div>
          <div>
            <dt>Qualification</dt>
            <dd>{subject.qualification.name}</dd>
          </div>
          {subject.subject.code ? (
            <div>
              <dt>{codeTerm}</dt>
              <dd>{subject.subject.code}</dd>
            </div>
          ) : null}
          {subject.subject.tiers ? (
            <div>
              <dt>Tiers</dt>
              <dd>{subject.subject.tiers}</dd>
            </div>
          ) : null}
          <div>
            <dt>Topics</dt>
            <dd>{syllabus.topics.length} · sample list</dd>
          </div>
        </dl>
        <p className="sr-only" role="status">
          {announce}
        </p>
      </PageHead>

      <div className="lsplit lsplit--subject">
        <ContinueTopic subject={subject} syllabus={syllabus} />
        <TopicOverview subject={subject} syllabus={syllabus} />
      </div>

      <div className="lws">
        {SUBJECT_TOOL_GROUPS.map((group) => (
          <section className="lws__group" key={group.id} aria-labelledby={`ws-${group.id}`}>
            <div className="lws__head">
              <h2 className="lsec__title" id={`ws-${group.id}`}>
                {group.label}
              </h2>
              <p className="lws__desc">{group.description}</p>
            </div>
            <ul className="lws__list">
              {group.tools.map((tool) => {
                const link = tools[tool.id] ?? {};
                const rule = TOOL_RULES[tool.id];
                const built = rule.built === true;
                const Icon = tool.icon;
                const badges = toolBadges(tool.id, accessState);
                const body = (
                  <>
                    <Icon className="lws__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
                    <span className="lws__text">
                      <span className="lws__label">{tool.label}</span>
                      <span className="lws__sub">{link.none ?? tool.description}</span>
                      <span className="lws__badges">
                        {badges.map((badge) => (
                          <span key={badge.label} className="tag" data-kind={badge.kind}>
                            {badge.label}
                          </span>
                        ))}
                        {rule.note ? <span className="lws__note">{rule.note}</span> : null}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={tool.id} className="lws__item" data-built={built && link.href ? "" : undefined}>
                    {built && link.href ? (
                      <Link className="lws__row" href={link.href}>
                        {body}
                        <ArrowRight className="lws__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="lws__row lws__row--static">
                        {body}
                        {link.related ? (
                          <Link className="lws__related" href={link.related.href}>
                            {link.related.label}
                          </Link>
                        ) : null}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="lnote-line">
        Each planned tool arrives in the phase shown and has no button until then. Open a topic to see its notes, videos
        and questions in one place.
      </p>
      <p className="lnote-line lnote-line--tight">
        In My Library for this subject: <Link href={routes.learnLibrary("saved", { subject: subjectKey })}>what you saved</Link> and{" "}
        <Link href={routes.learnLibrary("history", { subject: subjectKey })}>your study history</Link>.
      </p>
      <SampleFootnote>
        Prototype: which tools are free or Pro follows owner direction where it exists and is marked &ldquo;proposed&rdquo; or
        &ldquo;not decided&rdquo; otherwise. Labels change with the sample Pro state; nothing is locked or unlocked.
      </SampleFootnote>
    </div>
  );
}
