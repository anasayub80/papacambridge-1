import type { LearnerToolId } from "@/data/learner-access";
import { routes } from "@/lib/routes";
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  ChartLine,
  CirclePlay,
  Clapperboard,
  ClipboardList,
  FileText,
  Gem,
  House,
  Layers,
  Library,
  ListChecks,
  NotebookText,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/*
 * Learner portal navigation (Phase 1B.1), configuration only: the shell, the rail, the phone drawer
 * and the bottom bar all render from these lists. Individual study tools live inside a subject
 * workspace (SUBJECT_TOOL_GROUPS), not in the main navigation.
 */

export type LearnerNavId = "home" | "subjects" | "planner" | "progress" | "library" | "pro" | "settings";

export interface LearnerNavItem {
  readonly id: LearnerNavId;
  readonly label: string;
  /** Short label for the phone bottom bar. */
  readonly short: string;
  readonly href: string;
  readonly icon: LucideIcon;
  /** Second line in the expanded sidebar; the shell may replace it with live sample context. */
  readonly sub: string;
  /** Not built yet: the phase it is planned for. Its page says so; nothing pretends to work. */
  readonly planned?: string;
  /** Shown in the phone bottom bar (the rest are under More). */
  readonly bottomBar?: boolean;
}

export interface LearnerNavGroup {
  readonly id: string;
  readonly title: string | null;
  readonly items: readonly LearnerNavItem[];
}

export const LEARNER_NAV: readonly LearnerNavGroup[] = [
  {
    id: "start",
    title: null,
    items: [
      { id: "home", label: "Home", short: "Home", href: routes.learn(), icon: House, sub: "Pick up where you left off", bottomBar: true },
      { id: "subjects", label: "My subjects", short: "Subjects", href: routes.learnSubjects(), icon: BookOpen, sub: "Your subject workspaces", bottomBar: true },
    ],
  },
  {
    id: "plan",
    title: "Plan and track",
    items: [
      { id: "planner", label: "Study planner", short: "Planner", href: routes.learnPlanner(), icon: CalendarDays, sub: "Weekly study plan", planned: "1B.9" },
      { id: "progress", label: "My progress", short: "Progress", href: routes.learnProgress(), icon: ChartLine, sub: "Strengths and weaknesses", planned: "1B.9" },
    ],
  },
  {
    id: "account",
    title: "Your account",
    items: [
      { id: "library", label: "My Library", short: "Library", href: routes.learnLibrary(), icon: Library, sub: "Products, courses, saved", bottomBar: true },
      { id: "pro", label: "PapaCambridge Pro", short: "Pro", href: routes.learnPro(), icon: Gem, sub: "Fixed-period access" },
      { id: "settings", label: "Settings", short: "Settings", href: routes.learnSettings(), icon: Settings, sub: "Preferences and theme" },
    ],
  },
];

export const LEARNER_NAV_ITEMS: readonly LearnerNavItem[] = LEARNER_NAV.flatMap((group) => group.items);

/** The nav item a path belongs to: Home only on /learn itself, the others on their whole branch. */
export function activeNavId(pathname: string | null): LearnerNavId | null {
  const path = (pathname ?? "").replace(/\/+$/, "") || "/";
  if (path === routes.learn()) return "home";
  for (const item of LEARNER_NAV_ITEMS) {
    if (item.id !== "home" && (path === item.href || path.startsWith(`${item.href}/`))) return item.id;
  }
  return null;
}

/* ---------- Subject workspace: where the study tools live ---------- */

export interface SubjectTool {
  readonly id: LearnerToolId;
  readonly label: string;
  readonly description: string;
  readonly icon: LucideIcon;
}

export interface SubjectToolGroup {
  readonly id: "study" | "practice" | "improve";
  readonly label: string;
  readonly description: string;
  readonly tools: readonly SubjectTool[];
}

export const SUBJECT_TOOL_GROUPS: readonly SubjectToolGroup[] = [
  {
    id: "study",
    label: "Study",
    description: "Learn the topics",
    tools: [
      { id: "revision-notes", label: "Revision notes", description: "Topic-by-topic notes for this subject", icon: NotebookText },
      { id: "flashcards", label: "Flashcards", description: "Key facts by topic, with Know and Still learning piles", icon: Layers },
      { id: "revision-videos", label: "Revision videos", description: "Short topic videos beside the notes", icon: CirclePlay },
      { id: "crash-courses", label: "Crash courses", description: "Structured recaps before the exam", icon: Clapperboard },
    ],
  },
  {
    id: "practice",
    label: "Practice",
    description: "Answer exam questions",
    tools: [
      { id: "past-papers", label: "Past papers", description: "Question papers and mark schemes in the reader", icon: FileText },
      { id: "mcq-solver", label: "MCQ solver", description: "Answer multiple-choice papers online and get marked", icon: ListChecks },
      { id: "topic-questions", label: "Topic questions", description: "Questions sorted by syllabus topic", icon: BookMarked },
      { id: "mock-exams", label: "Mock exams", description: "Timed papers in exam conditions", icon: ClipboardList },
      { id: "solving-videos", label: "Past-paper solving videos", description: "Papers worked through question by question", icon: Clapperboard },
    ],
  },
  {
    id: "improve",
    label: "Improve",
    description: "Find and fix weak spots",
    tools: [
      { id: "strengths", label: "Strengths and weaknesses", description: "Scores by topic from your answers", icon: Target },
      { id: "mistakes", label: "Mistakes practice", description: "Retry the questions you got wrong", icon: RotateCcw },
      { id: "custom-tests", label: "Custom tests", description: "Choose topics, question types and length", icon: SlidersHorizontal },
      { id: "progress", label: "Learning progress", description: "What you have read, answered and watched", icon: TrendingUp },
    ],
  },
];
