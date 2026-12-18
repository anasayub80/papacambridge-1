import { STUDENT_PLAN, planHref } from "@/data/pricing";
import { CourseAccess } from "@/components/courses/course-access";
import { CourseCard } from "@/components/courses/course-card";
import { CourseCover, courseCoverOf } from "@/components/courses/course-cover";
import { CourseCurriculum } from "@/components/courses/course-curriculum";
import { CoursePreviewProvider, PreviewCoverButton, type PreviewItem } from "@/components/courses/course-preview";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import {
  courseCategoryName,
  courseStats,
  formatDuration,
  getCourse,
  getCourseCategory,
  getCourses,
  previewLessons,
  relatedCourses,
  SAMPLE_CLIPS,
} from "@/data/courses";
import { getBoardTerms } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { routes } from "@/lib/routes";
import { Check, ChevronRight, MonitorPlay } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { currentCourseAddress } from "@/data/former-course-categories";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import { COURSES_ON_SALE, PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";
import { formatUsd, SAMPLE_AMOUNTS, spokenSampleAmount } from "@/data/commerce";

type Props = PageProps<"/courses/[course]">;

// Every course page is built ahead; other addresses render on request only to forward an address
// from before the course categories changed (308) or to answer 404.
export function generateStaticParams() {
  return getCourses().map((course) => ({ course: course.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course) return NOT_FOUND_METADATA;
  // The category is part of the title, so two courses for one subject never share one.
  const category = course.category ? ` · ${getCourseCategory(course.category).title}` : "";
  return {
    title: `${course.title}${category} · ${course.board.code} ${course.qualification.name}`,
    description: `Sample course page for ${course.title} (${course.board.code} ${course.qualification.name}): ${courseCategoryName(course.category)}.`,
    alternates: { canonical: routes.course(course.slug) },
  };
}

/**
 * Course page, one template for every category: the course and its board context, the demo and
 * free previews, what it covers, the expandable curriculum, requirements and related courses. On
 * desktop the preview and access card stays in view beside the content; on phones it follows the
 * title, in the reading order. An address from before the owner's three categories
 * (`…-past-paper-solving`) moves to today's for good (308); the page takes no query, so it reads
 * none and stays built ahead. A course with no category yet keeps its page, without a category
 * crumb, and says it has none.
 */
export default async function CoursePage({ params }: Props) {
  const { course: slug } = await params;
  const moved = currentCourseAddress("/courses", slug, {});
  if (moved) permanentRedirect(moved);
  const course = getCourse(slug);
  if (!course) notFound();

  const category = course.category ? getCourseCategory(course.category) : null;
  const categoryName = courseCategoryName(course.category);
  const terms = getBoardTerms(course.board.slug);
  const stats = courseStats(course);
  const related = relatedCourses(course);
  const { board, qualification, subject } = course;
  const code = subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null;
  const items: PreviewItem[] = [
    ...(course.demo ? [{ id: "demo", title: SAMPLE_CLIPS[course.demo].title, label: "Course demo", clip: course.demo }] : []),
    ...previewLessons(course).map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      label: "Free preview lesson",
      clip: lesson.preview!,
    })),
  ];
  const facts = [
    { label: "Lessons", value: `${stats.lessons} in ${stats.sections} sections` },
    { label: "Video", value: formatDuration(stats.videoSec) },
    { label: "Free previews", value: String(stats.previews) },
  ];

  return (
    <PageContainer>
      <CoursePreviewProvider courseTitle={course.title} items={items}>
        <div className="cdp">
          <div className="cdp__intro">
            <PageIntro
              crumbs={[
                { label: "Home", href: "/" },
                { label: "Courses", href: routes.courses() },
                ...(category ? [{ label: category.title, href: routes.courses({ category: category.id }) }] : []),
                { label: course.title },
              ]}
              title={course.title}
              description={course.summary}
            >
              <p className="ph__meta">
                <span className={`tag ${category ? "tag--accent" : "tag--navy"}`}>{categoryName}</span>
                <span className="tag tag--amber">Sample course</span>
              </p>
              <dl className="cdp__ctx">
                <div>
                  <dt>Board</dt>
                  <dd>
                    <Link href={routes.board(board.slug)}>{terms.displayName}</Link>
                  </dd>
                </div>
                <div>
                  <dt>{terms.qualificationTerm}</dt>
                  <dd>
                    <Link href={routes.qualification(board.slug, qualification.slug)}>{qualification.name}</Link>
                  </dd>
                </div>
                <div>
                  <dt>Subject</dt>
                  <dd>
                    <Link href={routes.subject(board.slug, qualification.slug, subject.slug)}>
                      {subject.name}
                      {subject.tiers ? ` (${subject.tiers})` : ""}
                    </Link>
                  </dd>
                </div>
                {code ? (
                  <div>
                    <dt>{terms.codeTerm}</dt>
                    <dd className="pc-tabular">{subject.code}</dd>
                  </div>
                ) : null}
              </dl>
            </PageIntro>
          </div>

          <aside className="cdp__aside" aria-label="Preview and access">
            <div className="cdp__card">
              <PreviewCoverButton cover={<CourseCover cover={courseCoverOf(course)} className="cdp__art" />} hasDemo={Boolean(course.demo)} />
              <div className="cdp__card-body">
                {course.demo ? null : (
                  <p className="sample-note">No demo video is connected for this course yet.</p>
                )}
                <dl className="cdp__facts">
                  {facts.map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd className="pc-tabular">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="sample-note">Lesson counts and durations are sample values.</p>
                <div className="cdp__access">
                  {/* Courses can be bought only in the fixture environment, at a labelled sample amount (Batch 4B, D2). */}
                  {COURSES_ON_SALE ? (
                    <p className="cdp__price">
                      <span>
                        Price <span className="tag tag--amber">Sample</span>
                      </span>
                      <b>
                        <span aria-hidden="true">{formatUsd(SAMPLE_AMOUNTS.course)}</span>
                        <span className="sr-only">{spokenSampleAmount(SAMPLE_AMOUNTS.course)}</span>
                      </b>
                    </p>
                  ) : (
                    <p className="cdp__price">
                      <b>{PURCHASE_UNAVAILABLE}</b>
                    </p>
                  )}
                  <CourseAccess
                    slug={course.slug}
                    title={course.title}
                    board={board.slug}
                    boardCode={board.code}
                    category={categoryName}
                    context={`${qualification.name} · ${subject.name}${subject.code ? ` ${subject.code}` : ""}`}
                    {...(subject.code ? { code: subject.code } : {})}
                    subject={subject.name}
                    onSale={COURSES_ON_SALE}
                  />
                  <p id="access-why" className="cdp__why">
                    {COURSES_ON_SALE
                      ? "Demo checkout only: the price is a sample in US dollars, course prices and access aren’t decided, so nothing is charged and no access is granted."
                      : "Course prices and access aren’t decided, so no course can be bought yet. The previews and the curriculum stay open."}{" "}
                    Whether a <Link href={planHref()}>{STUDENT_PLAN}</Link> includes courses is not decided either.
                  </p>
                </div>
                <Link className="link-arrow cdp__player" href={routes.coursePlayer(course.slug)}>
                  <MonitorPlay width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Try the lesson player prototype
                </Link>
              </div>
            </div>
          </aside>

          <div className="cdp__body">
            <section className="pg__block" aria-labelledby="learn-heading">
              <h2 id="learn-heading" className="pg-h2">
                What this course covers
              </h2>
              <ul className="checks cdp__checks">
                {course.objectives.map((line) => (
                  <li key={line}>
                    <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <p className="sample-note cdp__inside-note">Sample objectives, written for design review.</p>
            </section>

            <section className="pg__block" aria-labelledby="content-heading">
              <div className="cdp__content-head">
                <h2 id="content-heading" className="pg-h2">
                  Course content
                </h2>
                <p className="pg-sub pc-tabular">
                  {stats.sections} sections · {stats.lessons} lessons · {formatDuration(stats.videoSec)} of video ·{" "}
                  {stats.previews} free {stats.previews === 1 ? "preview" : "previews"}
                </p>
              </div>
              <CourseCurriculum sections={course.sections} />
            </section>

            {course.requirements.length > 0 ? (
              <section className="pg__block" aria-labelledby="req-heading">
                <h2 id="req-heading" className="pg-h2">
                  Before you start
                </h2>
                <ul className="cdp__reqs">
                  {course.requirements.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {hasPastPapers(subject) ? (
                  <p className="ph__meta">
                    <Link className="link-arrow" href={routes.pastPapers(board.slug, qualification.slug, subject.slug)}>
                      Free past papers for {subject.name}
                      {subject.code ? ` ${subject.code}` : ""}
                      <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </p>
                ) : null}
              </section>
            ) : null}
          </div>
        </div>
      </CoursePreviewProvider>

      {related.length > 0 ? (
        <section className="pg__block cdp__related" aria-labelledby="related-heading">
          <h2 id="related-heading" className="pg-h2">
            Related courses
          </h2>
          <ul className="cgrid">
            {related.map((other) => (
              <CourseCard key={other.slug} course={other} />
            ))}
          </ul>
        </section>
      ) : null}

      <PrototypeNote>
        Prototype: this course is sample data. Lessons, durations and objectives are examples; instructors, prices,
        access, enrolment and whether a {STUDENT_PLAN} includes courses are not decided. Lock icons are display only: real access
        needs accounts and server checks in a later phase.
      </PrototypeNote>
    </PageContainer>
  );
}
