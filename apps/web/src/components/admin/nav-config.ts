import type { StaffRoleId } from "@/data/admin/roles";
import { ADMIN_ROOT } from "@/lib/admin-paths";
import {
  CirclePlay,
  ClipboardList,
  FileCheck,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  NotebookText,
  Receipt,
  Settings,
  Tag,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/*
 * Admin navigation (Phase 1C.1B), configuration only: the sidebar, the icon rail, the drawer, the
 * breadcrumbs, admin search and the planned-module pages all read this one list (owner-approved
 * labels and groups, 12 Dec 2026). Nested pages (tabs, detail views, editors) are never sidebar items.
 */

export type AdminNavId =
  | "dashboard"
  | "academics"
  | "papers"
  | "questions"
  | "notes"
  | "videos"
  | "mocks"
  | "catalog"
  | "students"
  | "orders"
  | "review"
  | "staff"
  | "settings";

/** A module not built yet: its page says which phase adds it and what it will hold, and nothing pretends to work. */
export interface PlannedModule {
  readonly phase: string;
  readonly holds: readonly string[];
  /** Today's models and learner surfaces it will manage. */
  readonly models: string;
}

export interface AdminNavItem {
  readonly id: AdminNavId;
  readonly label: string;
  readonly href: string;
  readonly icon: LucideIcon;
  /** Which proposed roles the reviewer's role preview shows it to. Never authorization. */
  readonly roles: readonly StaffRoleId[] | "all";
  readonly planned?: PlannedModule;
  /** Shows how many sample items wait for review. */
  readonly count?: "review";
}

export interface AdminNavGroup {
  readonly id: "overview" | "content" | "business" | "operations";
  readonly title: string | null;
  readonly items: readonly AdminNavItem[];
}

const CONTENT_ROLES: readonly StaffRoleId[] = ["owner", "editor", "reviewer"];

export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    id: "overview",
    title: null,
    items: [{ id: "dashboard", label: "Dashboard", href: ADMIN_ROOT, icon: LayoutDashboard, roles: "all" }],
  },
  {
    id: "content",
    title: "Content",
    items: [
      {
        id: "academics",
        label: "Boards and syllabuses",
        href: `${ADMIN_ROOT}/academics`,
        icon: Layers,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.2",
          holds: ["Boards, qualifications and subjects", "Syllabus versions with stable topic and subtopic ids", "Exam sessions and timetables"],
          models: "boards.ts, curriculum.ts, syllabus.ts, topics.ts, timetables.ts",
        },
      },
      {
        id: "papers",
        label: "Past papers",
        href: `${ADMIN_ROOT}/papers`,
        icon: FileText,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.3",
          holds: [
            "Question papers, mark schemes, inserts, examiner reports and thresholds",
            "Metadata: board, subject, session, component and variant",
            "Source documents and their content-rights records",
          ],
          models: "past-papers.ts (PastPaper, PaperDocument, SeriesGroup)",
        },
      },
      {
        id: "questions",
        label: "Question bank",
        href: `${ADMIN_ROOT}/questions`,
        icon: ListChecks,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.4",
          holds: [
            "Written questions typed in by hand, with parts and mark-scheme points",
            "MCQs with keys and explanations",
            "Answer-key checks by a second person",
            "Topic tags against a syllabus version",
          ],
          models: "learning/model.ts (TopicQuestion, QuestionScheme), mcq/model.ts (McqQuestion, McqKey)",
        },
      },
      {
        id: "notes",
        label: "Notes and flashcards",
        href: `${ADMIN_ROOT}/notes`,
        icon: NotebookText,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.5",
          holds: ["Revision notes as structured sections, never raw HTML", "Flashcard decks and cards", "Links to topic videos and questions"],
          models: "learning/model.ts (RevisionNote, NoteSection, FlashcardDeck)",
        },
      },
      {
        id: "videos",
        label: "Videos and courses",
        href: `${ADMIN_ROOT}/videos`,
        icon: CirclePlay,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.6",
          holds: ["Video records and chapters linked to questions, topics and note sections", "Courses, sections and lessons", "How each is reached: a plan feature or a course purchase"],
          models: "video/model.ts (VideoResource), course-model.ts",
        },
      },
      {
        id: "mocks",
        label: "Mocks and practice",
        href: `${ADMIN_ROOT}/mocks`,
        icon: ClipboardList,
        roles: CONTENT_ROLES,
        planned: {
          phase: "1C.7",
          holds: ["Mock exams built from the question bank", "Practice papers", "Versions that students' attempts refer to"],
          models: "assessment/model.ts (AssessmentDefinition), products.ts",
        },
      },
    ],
  },
  {
    id: "business",
    title: "Students and sales",
    items: [
      {
        id: "catalog",
        label: "Plans and products",
        href: `${ADMIN_ROOT}/catalog`,
        icon: Tag,
        roles: ["owner", "commerce"],
        planned: {
          phase: "1C.9",
          holds: [
            "Go, Plus, Pro and Ultra by board and level: price, currency, access end date, included features and Predicted Papers add-ons",
            "Pro session packages (today's /pro) and products, listed apart until the owner reconciles them",
            "A price change creates a new offer version; orders keep the version they bought",
          ],
          models: "pricing.ts, pro-sessions.ts, products.ts",
        },
      },
      {
        id: "students",
        label: "Students",
        href: `${ADMIN_ROOT}/students`,
        icon: UsersRound,
        roles: ["owner", "support", "commerce"],
        planned: {
          phase: "1C.9",
          holds: ["Account lookup: name, email, sign-in status, plans and orders", "No answers, progress, notes or assistant conversations"],
          models: "account and order records (Phases 3 and 5)",
        },
      },
      {
        id: "orders",
        label: "Orders and access",
        href: `${ADMIN_ROOT}/orders`,
        icon: Receipt,
        roles: ["owner", "support", "commerce"],
        planned: {
          phase: "1C.9",
          holds: ["Orders and the offer each one bought", "Access grants with their order, start and end", "Granting or removing access with a recorded reason"],
          models: "sample-orders.ts, library-fixtures.ts, pro-sessions.ts",
        },
      },
    ],
  },
  {
    id: "operations",
    title: "Operations",
    items: [
      { id: "review", label: "Review and publishing", href: `${ADMIN_ROOT}/review`, icon: FileCheck, roles: CONTENT_ROLES, count: "review" },
      {
        id: "staff",
        label: "Staff and permissions",
        href: `${ADMIN_ROOT}/staff`,
        icon: KeyRound,
        roles: ["owner"],
        planned: {
          phase: "1C.10",
          holds: ["Staff and their roles", "The permission matrix, read-only until roles are final", "An audit log of staff actions"],
          models: "none yet (staff roles on the server come in Phase 3)",
        },
      },
    ],
  },
];

/** Settings live in the staff account menu, not the sidebar (owner-approved, 12 Dec 2026). */
export const ADMIN_SETTINGS: AdminNavItem = {
  id: "settings",
  label: "Settings",
  href: `${ADMIN_ROOT}/settings`,
  icon: Settings,
  roles: "all",
  planned: {
    phase: "1C.10",
    holds: ["Your appearance and notification preferences", "Platform settings, once the owner decides which there are"],
    models: "none yet",
  },
};

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [...ADMIN_NAV.flatMap((group) => group.items), ADMIN_SETTINGS];

/** The modules that show a planned page in 1C.1 (each gets a static route). */
export const PLANNED_MODULES: readonly AdminNavItem[] = ADMIN_NAV_ITEMS.filter((item) => item.planned);

export function getNavItem(id: AdminNavId): AdminNavItem {
  return ADMIN_NAV_ITEMS.find((item) => item.id === id)!;
}

/** Whether the role preview shows this destination. Presentation only: the server decides access. */
export function previewShows(item: AdminNavItem, role: StaffRoleId): boolean {
  return item.roles === "all" || item.roles.includes(role);
}

function cleanPath(pathname: string | null): string {
  return (pathname ?? "").replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
}

/** The destination a path belongs to: Dashboard only on /admin itself, the others on their whole branch. */
export function activeAdminNavId(pathname: string | null): AdminNavId | null {
  const path = cleanPath(pathname);
  if (path === ADMIN_ROOT) return "dashboard";
  for (const item of ADMIN_NAV_ITEMS) {
    if (item.id !== "dashboard" && (path === item.href || path.startsWith(`${item.href}/`))) return item.id;
  }
  return null;
}

export interface AdminCrumb {
  readonly label: string;
  readonly href?: string;
}

/** The top bar's trail: "Admin / Review and publishing". The dashboard is the trail's root. */
export function adminCrumbs(pathname: string | null): AdminCrumb[] {
  const id = activeAdminNavId(pathname);
  if (id === "dashboard") return [{ label: "Dashboard" }];
  if (!id) return [{ label: "Admin", href: ADMIN_ROOT }, { label: "Not found" }];
  return [{ label: "Admin", href: ADMIN_ROOT }, { label: getNavItem(id).label }];
}
