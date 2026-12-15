import { PARENT_ROOT } from "@/lib/parent-paths";

/*
 * Parent / Guardian navigation (Phase 1D.2), configuration only: the section row, the child
 * switcher, the account menu, the bell and the planned pages all read this one list. Names follow
 * the approved information architecture (1D.1 §6, G2 and G4): Overview, Progress, Results, Activity
 * and Reports per child; Children; Notifications as a bell; Settings in the account menu; no
 * "Analytics". Only Overview is built in 1D.2; the rest are honest "Planned · 1D.x" pages.
 */

/** A destination not built yet: its page says which subphase adds it and what it will hold. */
export interface PlannedDestination {
  readonly phase: string;
  readonly holds: readonly string[];
}

export type ChildSectionId = "overview" | "progress" | "results" | "activity" | "reports";

export interface ChildSection {
  readonly id: ChildSectionId;
  readonly label: string;
  /** The path after `/parent/children/[child]`: empty for the overview. */
  readonly segment: string;
  readonly planned?: PlannedDestination;
}

export const CHILD_SECTIONS: readonly ChildSection[] = [
  { id: "overview", label: "Overview", segment: "" },
  {
    id: "progress",
    label: "Progress",
    segment: "progress",
    planned: {
      phase: "1D.4",
      holds: [
        "Each subject's practice categories as words and a bar, with practice marked and course completion",
        "A page per subject: topics with their category and how much practice it is based on",
        "Video and topic note completion",
      ],
    },
  },
  {
    id: "results",
    label: "Results",
    segment: "results",
    planned: {
      phase: "1D.5",
      holds: [
        "Mocks and practice tests: subject, day, timed or untimed, and the score by marking source",
        "One result: the total and each section or topic, with earlier attempts of the same mock",
        "No answers or question text, and never an official or predicted grade",
      ],
    },
  },
  {
    id: "activity",
    label: "Activity",
    segment: "activity",
    planned: {
      phase: "1D.4",
      holds: ["The last weeks as days with or without study", "Items completed each week, by type", "Courses in progress"],
    },
  },
  {
    id: "reports",
    label: "Reports",
    segment: "reports",
    planned: {
      phase: "1D.5",
      holds: ["A printable summary for a period you choose", "Practice on PapaCambridge, never official results"],
    },
  },
];

/** The planned per-child sections, each with its own static route segment. */
export const PLANNED_SECTION_IDS = CHILD_SECTIONS.filter((section) => section.planned).map((section) => section.segment);

export type AccountDestinationId = "children" | "notifications" | "settings";

export interface AccountDestination {
  readonly id: AccountDestinationId;
  readonly label: string;
  readonly href: string;
  readonly planned: PlannedDestination;
}

export const ACCOUNT_DESTINATIONS: readonly AccountDestination[] = [
  {
    id: "children",
    label: "Children",
    href: `${PARENT_ROOT}/children`,
    planned: {
      phase: "1D.3",
      holds: [
        "Linked children, requests waiting for an answer, requests not accepted and ended links",
        "Link a child: a request to their email address, or a code they made in their own account",
        "What you can see for each child, and ending access",
      ],
    },
  },
  {
    id: "notifications",
    label: "Notifications",
    href: `${PARENT_ROOT}/notifications`,
    planned: {
      phase: "1D.6",
      holds: ["Updates grouped by day, filtered by child, each opening its page", "In-app only in the prototype"],
    },
  },
  {
    id: "settings",
    label: "Settings",
    href: `${PARENT_ROOT}/settings`,
    planned: {
      phase: "1D.6",
      holds: ["Your profile", "Which updates you get", "Privacy and data", "Security and sign-out"],
    },
  },
];

export function getChildSection(id: ChildSectionId): ChildSection {
  return CHILD_SECTIONS.find((section) => section.id === id)!;
}

export function getAccountDestination(id: AccountDestinationId): AccountDestination {
  return ACCOUNT_DESTINATIONS.find((destination) => destination.id === id)!;
}

export function childHref(linkId: string, section: ChildSectionId = "overview"): string {
  const { segment } = getChildSection(section);
  const base = `${PARENT_ROOT}/children/${encodeURIComponent(linkId)}`;
  return segment ? `${base}/${segment}` : base;
}

export type ParentLocation =
  | { readonly kind: "home" }
  | { readonly kind: "child"; readonly linkId: string; readonly section: ChildSectionId | null }
  | { readonly kind: "account"; readonly id: AccountDestinationId }
  | { readonly kind: "other" };

function cleanPath(pathname: string | null): string {
  return (pathname ?? "").replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
}

/**
 * Where a /parent path is. A child path keeps the link id (opaque) and the section, or `null` for a
 * section that does not exist (the page is then the portal's 404).
 */
export function parentLocation(pathname: string | null): ParentLocation {
  const path = cleanPath(pathname);
  if (path === PARENT_ROOT) return { kind: "home" };
  for (const destination of ACCOUNT_DESTINATIONS) {
    if (path === destination.href) return { kind: "account", id: destination.id };
  }
  const match = path.match(/^\/parent\/children\/([^/]+)(?:\/([^/]+))?$/);
  if (match) {
    let linkId = match[1]!;
    try {
      linkId = decodeURIComponent(linkId);
    } catch {
      /* a malformed id is simply an unknown link */
    }
    const segment = match[2] ?? "";
    const section = CHILD_SECTIONS.find((item) => item.segment === segment)?.id ?? null;
    return { kind: "child", linkId, section };
  }
  return { kind: "other" };
}

/** The same section for another child: switching keeps the current section (1D.1 §6). */
export function switchChildHref(pathname: string | null, nextLinkId: string): string {
  const location = parentLocation(pathname);
  return childHref(nextLinkId, location.kind === "child" && location.section ? location.section : "overview");
}

/** The page title's words: "Progress · Aisha · Parent / Guardian · PapaCambridge". */
export const PORTAL_NAME = "Parent / Guardian";

export function portalTitle(...parts: readonly string[]): string {
  return [...parts, PORTAL_NAME, "PapaCambridge"].join(" · ");
}
