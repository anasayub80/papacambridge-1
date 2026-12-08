"use client";

import {
  formatDuration,
  LESSON_TYPES,
  lessonAccess,
  sectionSeconds,
  type CourseSection,
  type LessonType,
} from "@/data/course-model";
import { BookOpenText, ChevronDown, CirclePlay, Lock, PencilLine, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { PreviewLessonButton } from "./course-preview";

export const LESSON_ICONS: Record<LessonType, LucideIcon> = {
  video: CirclePlay,
  walkthrough: CirclePlay,
  practice: PencilLine,
  reading: BookOpenText,
};

export function lessonCount(n: number): string {
  return `${n} ${n === 1 ? "lesson" : "lessons"}`;
}

/**
 * The public curriculum (config-driven: it renders whatever sections and lesson types the course
 * has). Each section shows its title and lesson summary and expands to its lessons: title, type,
 * sample duration, and either a free Preview or a lock. Locked rows are plain text: the public
 * page never links to, or carries media for, a locked lesson.
 */
export function CourseCurriculum({ sections }: { sections: readonly CourseSection[] }) {
  const baseId = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(sections[0] ? [sections[0].id] : []));
  const allOpen = sections.every((section) => open.has(section.id));
  const toggle = (id: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="ccur">
      <div className="ccur__bar">
        <button
          type="button"
          className="ccur__all"
          onClick={() => setOpen(allOpen ? new Set() : new Set(sections.map((section) => section.id)))}
        >
          {allOpen ? "Collapse all sections" : "Expand all sections"}
        </button>
      </div>
      <ul className="ccur__list">
        {sections.map((section, index) => {
          const isOpen = open.has(section.id);
          const panelId = `${baseId}-${section.id}`;
          const seconds = sectionSeconds(section);
          const previews = section.lessons.filter((lesson) => lesson.preview).length;
          return (
            <li key={section.id} className="ccur__sec" data-open={isOpen ? "" : undefined}>
              <h3 className="ccur__h">
                <button
                  type="button"
                  className="ccur__toggle"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(section.id)}
                >
                  <ChevronDown className="ccur__chev" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  <span className="ccur__title">
                    <span className="sr-only">Section {index + 1}: </span>
                    {section.title}
                  </span>
                  <span className="ccur__meta pc-tabular">
                    <span className="sr-only">, </span>
                    {lessonCount(section.lessons.length)}
                    {seconds ? ` · ${formatDuration(seconds)}` : ""}
                    {previews ? <span className="ccur__free"> · {previews} free</span> : null}
                  </span>
                </button>
              </h3>
              <div className="ccur__panel" id={panelId} inert={!isOpen}>
                <div className="ccur__clip">
                  <ol className="ccur__lessons">
                    {section.lessons.map((lesson) => {
                      const Icon = LESSON_ICONS[lesson.type];
                      const access = lessonAccess(lesson);
                      return (
                        <li key={lesson.id} className="ccur__lesson" data-access={access}>
                          <Icon className="ccur__ic" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
                          <span className="ccur__ltitle">{lesson.title}</span>
                          <span className="ccur__ldetail pc-tabular">
                            <span>{LESSON_TYPES[lesson.type].label}</span>
                            {lesson.durationSec ? <span>{formatDuration(lesson.durationSec)}</span> : null}
                          </span>
                          <span className="ccur__access">
                            {access === "preview" ? (
                              <PreviewLessonButton lessonId={lesson.id} lessonTitle={lesson.title} />
                            ) : (
                              <span className="ccur__lock">
                                <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
                                <span className="sr-only">Locked</span>
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
