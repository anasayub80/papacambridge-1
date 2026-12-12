import type { LearnerToolId } from "@/data/learner-access";
import { STUDENT_PLAN } from "@/data/pricing";
import { routes } from "@/lib/routes";
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  ChartLine,
  CirclePlay,
  ClipboardList,
  FileText,
  Gem,
  GraduationCap,
  House,
  Layers,
  Library,
  ListChecks,
  NotebookText,
  Settings,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/*
 * Learner portal navigation (Phase 1B.1, simplified in 1B.11B), configuration only: the sidebar,
 * the icon rail, the tablet drawer, the phone bottom bar and the phone More sheet all render from
 * this one list, so a destination appears once wherever it is shown.
 */

export type LearnerNavId =
  | "home"
  | "subjects"
  | "papers"
  | "mcq"
  | "resources"
  | "planner"
  | "progress"
  | "library"
  | "pro"
  | "settings";

export interface LearnerNavItem {
  readonly id: LearnerNavId;
  readonly label: string;
  /** Short label for the phone bottom bar. */
  readonly short: string;
  /** The sidebar's second line: what the destination holds (Pro shows its pass instead). */
  readonly sub: string;
  readonly href: string;
  readonly icon: LucideIcon;
  /** Not built yet: the phase it is planned for. Its page says so; nothing pretends to work. */
  readonly planned?: string;
  /** Shown in the phone bottom bar (the rest are in the More sheet). */
  readonly bottomBar?: boolean;
}

export interface LearnerNavGroup {
  readonly id: "study" | "plan" | "personal";
  readonly title: string | null;
  readonly items: readonly LearnerNavItem[];
}

export const LEARNER_NAV: readonly LearnerNavGroup[] = [
  {
    id: "study",
    title: null,
    items: [
      { id: "home", label: "Home", short: "Home", sub: "Resume and today's plan", href: routes.learn(), icon: House, bottomBar: true },
      { id: "subjects", label: "My subjects", short: "Subjects", sub: "Topics and study tools", href: routes.learnSubjects(), icon: BookOpen, bottomBar: true },
      { id: "papers", label: "Past papers", short: "Papers", sub: "Papers and mark schemes", href: routes.learnPapers(), icon: FileText, bottomBar: true },
      { id: "mcq", label: "MCQ practice", short: "MCQ", sub: "Solve and get marked", href: routes.learnMcq(), icon: ListChecks, bottomBar: true },
      { id: "resources", label: "Courses and resources", short: "Courses", sub: "Courses and study packs", href: routes.learnResources(), icon: GraduationCap },
    ],
  },
  {
    id: "plan",
    title: "Plan and track",
    items: [
      { id: "planner", label: "Study planner", short: "Planner", sub: "Plan your study days", href: routes.learnPlanner(), icon: CalendarDays },
      { id: "progress", label: "My progress", short: "Progress", sub: "Mistakes and weak spots", href: routes.learnProgress(), icon: ChartLine },
    ],
  },
  {
    id: "personal",
    title: "Personal",
    items: [
      { id: "library", label: "My Library", short: "Library", sub: "Saved and bought items", href: routes.learnLibrary(), icon: Library },
      { id: "pro", label: STUDENT_PLAN, short: "Plan", sub: "Your plan and its last day", href: routes.learnPro(), icon: Gem },
      { id: "settings", label: "Settings", short: "Settings", sub: "Account and preferences", href: routes.learnSettings(), icon: Settings },
    ],
  },
];

export const LEARNER_NAV_ITEMS: readonly LearnerNavItem[] = LEARNER_NAV.flatMap((group) => group.items);

/** Phones: at most four destinations beside More; everything else is in the More sheet. */
export const BOTTOM_BAR_ITEMS: readonly LearnerNavItem[] = LEARNER_NAV_ITEMS.filter((item) => item.bottomBar);
export const MORE_ITEMS: readonly LearnerNavItem[] = LEARNER_NAV_ITEMS.filter((item) => !item.bottomBar);

function cleanPath(pathname: string | null): string {
  return (pathname ?? "").replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
}

/** The nav item a path belongs to: Home only on /learn itself, the others on their whole branch. */
export function activeNavId(pathname: string | null): LearnerNavId | null {
  const path = cleanPath(pathname);
  if (path === routes.learn()) return "home";
  for (const item of LEARNER_NAV_ITEMS) {
    if (item.id !== "home" && (path === item.href || path.startsWith(`${item.href}/`))) return item.id;
  }
  return null;
}

/** The subject a learner path is inside ("caie/igcse/physics-0625"), or null. */
export function subjectKeyIn(pathname: string | null): string | null {
  const match = cleanPath(pathname).match(/^\/learn\/subjects\/([^/]+\/[^/]+\/[^/]+)(?:\/|$)/);
  return match ? match[1]! : null;
}

export interface LearnerCrumb {
  readonly label: string;
  /** A link for every level but the page itself. */
  readonly href?: string;
  /** The subject level: offers the student's other subjects. */
  readonly subjectKey?: string;
}

/** Inside a subject: the tool a path opens, by its first segment after the subject. */
const SUBJECT_PAGES: Readonly<Record<string, string>> = {
  topics: "Topics",
  papers: "Past papers",
  mcq: "MCQ practice",
  videos: "Videos",
  mocks: "Mock exams",
  tests: "Custom tests",
  assessment: "Mock exam",
  results: "Results",
  progress: "Progress",
};

/**
 * Where the student is, for the top bar: one linked trail ("My subjects / Physics 0625 / Motion"),
 * so pages need not repeat it. `subjectName` and `topicName` resolve the labels a path can't spell.
 */
export function learnerCrumbs(
  pathname: string | null,
  names: { subject?: (key: string) => string | null; topic?: (key: string, topic: string) => string | null; settings?: (path: string) => string | null } = {},
): LearnerCrumb[] {
  const path = cleanPath(pathname);
  const id = activeNavId(path);
  const item = LEARNER_NAV_ITEMS.find((entry) => entry.id === id);
  if (!item) return [{ label: "Learner area" }];
  if (path === item.href) return [{ label: item.label }];
  if (id === "subjects") {
    const key = subjectKeyIn(path);
    if (!key) return [{ label: item.label }];
    const subjectHref = `/learn/subjects/${key}`;
    const subject = { label: names.subject?.(key) ?? "Subject", subjectKey: key };
    const rest = path.slice(subjectHref.length).split("/").filter(Boolean);
    if (!rest.length) return [{ label: item.label, href: item.href }, subject];
    const trail: LearnerCrumb[] = [{ label: item.label, href: item.href }, { ...subject, href: subjectHref }];
    if (rest[0] === "topics" && rest[1]) {
      const topic = names.topic?.(key, rest[1]) ?? "Topic";
      if (rest[2]) return [...trail, { label: topic, href: `${subjectHref}/topics/${rest[1]}` }, { label: rest[2] === "flashcards" ? "Flashcards" : "Questions" }];
      return [...trail, { label: topic }];
    }
    if (rest[0] === "mocks" && rest[1]) return [...trail, { label: "Mock exams", href: `${subjectHref}/mocks` }, { label: "Mock exam" }];
    return [...trail, { label: SUBJECT_PAGES[rest[0]!] ?? item.label }];
  }
  if (id === "settings") {
    const label = names.settings?.(path) ?? null;
    return label ? [{ label: item.label, href: item.href }, { label }] : [{ label: item.label }];
  }
  return [{ label: item.label }];
}

/* ---------- Subject page: where the study tools live (1B.11D) ---------- */

export type SubjectDestinationId = "notes" | "topical" | "papers" | "mcq" | "flashcards" | "mocks" | "videos" | "progress";

/**
 * One tile on the subject page. A destination groups related tools under one name a student
 * recognises; each tool keeps its own page and access rule (`tools`). `feature` decides the tag.
 */
export interface SubjectDestination {
  readonly id: SubjectDestinationId;
  readonly label: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly tools: readonly LearnerToolId[];
}

export const SUBJECT_DESTINATIONS: readonly SubjectDestination[] = [
  { id: "notes", label: "Revision notes", description: "Read topic by topic", icon: NotebookText, tools: ["revision-notes"] },
  { id: "topical", label: "Topical questions", description: "Answer and mark questions by topic", icon: BookMarked, tools: ["topic-questions"] },
  { id: "papers", label: "Past papers", description: "Question papers and mark schemes", icon: FileText, tools: ["past-papers"] },
  { id: "mcq", label: "MCQ practice", description: "Solve online, marked straight away", icon: ListChecks, tools: ["mcq-solver"] },
  { id: "flashcards", label: "Flashcards", description: "Key facts by topic", icon: Layers, tools: ["flashcards"] },
  { id: "mocks", label: "Mock exams and tests", description: "Timed papers and your own tests", icon: ClipboardList, tools: ["mock-exams", "custom-tests"] },
  { id: "videos", label: "Videos and courses", description: "Topic and solution videos", icon: CirclePlay, tools: ["revision-videos", "solving-videos", "crash-courses"] },
  { id: "progress", label: "Progress", description: "Mistakes, strengths and weak spots", icon: TrendingUp, tools: ["progress", "strengths", "mistakes"] },
];
