"use client";

import { SYNTHETIC_COURSES, type SyntheticCoursePreview } from "@/data/synthetic-catalog";
import { Badge, buttonClasses } from "@papacambridge/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CONCEPT_ART, ThemeArt } from "./concept-art";

/**
 * Course thumbnail banner (concept 01 light / 02 dark). The concept strips are small, so
 * each sits at native size in the bottom-right corner and fades into the banner surface
 * instead of being stretched to the card width. Dark variants keep their baked play icon.
 */
function CourseThumbnail({ course }: { course: SyntheticCoursePreview }) {
  const variants = CONCEPT_ART.course[course.visualKind];
  return (
    <div className="relative h-[112px] overflow-hidden border-b border-border bg-raised">
      <ThemeArt
        light={variants.light}
        dark={variants.dark}
        className="pc-art-fade absolute bottom-0 right-0 h-auto max-w-full"
      />
      <span className="absolute left-3 top-3">
        <Badge tone={course.category === "Past-Paper Solving" ? "accent" : "secondary"}>
          {course.category}
        </Badge>
      </span>
    </div>
  );
}

export function CoursesSection() {
  return (
    <section
      id="courses"
      aria-labelledby="courses-heading"
      className="border-y border-border bg-sidebar"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="courses-heading"
              className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-text"
            >
              Past-paper solving &amp; crash courses
            </h2>
            <p className="mt-1 text-[15px] text-text-secondary">
              Focused video lessons built around past exam papers and key syllabus topics.
            </p>
          </div>
          <Link
            href="/preview/courses"
            className={buttonClasses({
              variant: "outline",
              size: "sm",
              className: "self-start sm:self-auto",
            })}
          >
            <span>Browse all courses</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
          {SYNTHETIC_COURSES.map((course) => (
            <Link
              key={course.id}
              href={course.href}
              className="group flex flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface hover:border-border-strong transition-colors"
            >
              <div>
                <CourseThumbnail course={course} />
                <div className="p-5">
                  <p className="pc-tabular text-[12px] font-medium text-muted">
                    {course.boardCode} {course.qualification} · {course.syllabusCode}
                  </p>
                  <h3 className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-text group-hover:text-accent-text transition-colors">
                    {course.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-text-secondary">
                    {course.summary}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3 text-[12px]">
                <span className="text-muted">{course.meta}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-text group-hover:text-accent-text transition-colors">
                  <span>View</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
