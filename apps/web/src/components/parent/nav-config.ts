import { PARENT_ROOT } from "@/lib/parent-paths";

/*
 * Parent / Guardian navigation (Phase 1D.2), configuration only: the section row, the child
 * switcher, the account menu, the bell and the Settings pages all read this one list. Names follow
 * the approved information architecture (1D.1 §6, G2 and G4): Overview, Progress, Results, Activity
 * and Reports per child; Children; Notifications as a bell and a page; Settings in the account menu;
 * no "Analytics". Every destination is built since 1D.6 (Notifications, Settings and its pages): none
 * is a planned placeholder any more, so the placeholder pages and their tags are gone.
 */

export type ChildSectionId = "overview" | "progress" | "results" | "activity" | "reports";

export interface ChildSection {
  readonly id: ChildSectionId;
  readonly label: string;
  /** The path after `/parent/children/[child]`: empty for the overview. */
  readonly segment: string;
}

export const CHILD_SECTIONS: readonly ChildSection[] = [
  { id: "overview", label: "Overview", segment: "" },
  { id: "progress", label: "Progress", segment: "progress" },
  { id: "results", label: "Results", segment: "results" },
  { id: "activity", label: "Activity", segment: "activity" },
  { id: "reports", label: "Reports", segment: "reports" },
];

export type AccountDestinationId = "children" | "notifications" | "settings";

export interface AccountDestination {
  readonly id: AccountDestinationId;
  readonly label: string;
  readonly href: string;
}

export const ACCOUNT_DESTINATIONS: readonly AccountDestination[] = [
  { id: "children", label: "Children", href: `${PARENT_ROOT}/children` },
  { id: "notifications", label: "Notifications", href: `${PARENT_ROOT}/notifications` },
  { id: "settings", label: "Settings", href: `${PARENT_ROOT}/settings` },
];

/**
 * The guardian's own Settings pages (1D.6; 1D.1 §7 and S17–S21, the 1B.10 drill-down pattern): the
 * overview at `/parent/settings`, then one page each. Children stays the one place to manage links;
 * Settings links to it and never repeats it.
 */
export type SettingsPageId = "profile" | "security" | "notifications" | "privacy";

export const SETTINGS_PAGES: Readonly<Record<SettingsPageId, { readonly label: string; readonly segment: string }>> = {
  profile: { label: "Profile", segment: "profile" },
  security: { label: "Email and sign-in", segment: "security" },
  notifications: { label: "Notification settings", segment: "notifications" },
  privacy: { label: "Privacy and data", segment: "privacy" },
};

export function settingsHref(page?: SettingsPageId): string {
  const base = getAccountDestination("settings").href;
  return page ? `${base}/${SETTINGS_PAGES[page].segment}` : base;
}

/** The notification centre (S16), with its filters in the query when given ("show=unread&child=lk-…"). */
export function notificationsHref(query = ""): string {
  const base = getAccountDestination("notifications").href;
  return query ? `${base}?${query.replace(/^\?/, "")}` : base;
}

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

/**
 * A subject's address under Progress (1D.1 §7, S9): its name and syllabus code, "mathematics-0580".
 * Both are always shown to a linked guardian, so the address reveals nothing the page doesn't.
 */
export function subjectSegment(subject: { readonly name: string; readonly code: string }): string {
  return `${subject.name}-${subject.code}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** `/parent/children/[child]/progress/[subject]`: one subject's progress (1D.4). */
export function subjectHref(linkId: string, subject: { readonly name: string; readonly code: string }): string {
  return `${childHref(linkId, "progress")}/${subjectSegment(subject)}`;
}

/** `/parent/children/[child]/results/[result]`: one mock or test result (S11, 1D.5), by its opaque id. */
export function resultHref(linkId: string, resultId: string): string {
  return `${childHref(linkId, "results")}/${encodeURIComponent(resultId)}`;
}

/** `/parent/children/[child]/reports/[period]`: one period's printable report (S14, 1D.5). */
export function reportHref(linkId: string, periodId: string): string {
  return `${childHref(linkId, "reports")}/${encodeURIComponent(periodId)}`;
}

/** Link a child (S4): a static segment, which Next matches before a child's link id. */
export const LINK_CHILD_HREF = `${PARENT_ROOT}/children/link`;

/** Guardian sign-in by an emailed one-time code (S2, 1D.3B). Open while signed out. */
export const SIGN_IN_HREF = `${PARENT_ROOT}/sign-in`;

/** An invitation a student's Student Plan purchase made (1D.3B), and a preview of its email. Open while signed out. */
export function invitationHref(token: string, email = false): string {
  return `${PARENT_ROOT}/invitation/${encodeURIComponent(token)}${email ? "/email" : ""}`;
}

/**
 * A child's pages that are not sections of the row: what you can see and ending access (S15), and
 * their Student Plan (1D.3C). They sit under the child, so the switcher and section row keep the child.
 */
export type ChildPageId = "access" | "plan";

export const CHILD_PAGES: Readonly<Record<ChildPageId, { readonly label: string; readonly segment: string }>> = {
  access: { label: "What you can see", segment: "access" },
  plan: { label: "Student Plan", segment: "plan" },
};

export function childPageHref(linkId: string, page: ChildPageId): string {
  return `${PARENT_ROOT}/children/${encodeURIComponent(linkId)}/${CHILD_PAGES[page].segment}`;
}

/**
 * The steps of buying a Student Plan for one child (1D.3C), under their Student Plan page: choose
 * (the plans configurator) and the demo checkout. The child is in the path, never in the plan choice,
 * so the choice cannot follow another child.
 */
export type PlanStep = "buy" | "checkout";

export const PLAN_STEPS: Readonly<Record<PlanStep, { readonly label: string; readonly segment: string }>> = {
  buy: { label: "Buy a Student Plan", segment: "buy" },
  checkout: { label: "Checkout", segment: "checkout" },
};

/** `/parent/children/[child]/plan/buy`, with the plan choice's query when given ("plan=plus&subject=…"). */
export function planStepHref(linkId: string, step: PlanStep, query = ""): string {
  const base = `${childPageHref(linkId, "plan")}/${PLAN_STEPS[step].segment}`;
  return query ? `${base}?${query.replace(/^\?/, "")}` : base;
}

export type ParentLocation =
  | { readonly kind: "home" }
  | {
      readonly kind: "child";
      readonly linkId: string;
      readonly section: ChildSectionId | null;
      /** A page inside the section (1D.4, 1D.5): one subject, one result or one report period. */
      readonly subject?: string;
      readonly result?: string;
      readonly period?: string;
    }
  | { readonly kind: "child-page"; readonly linkId: string; readonly page: ChildPageId; readonly step?: PlanStep }
  | { readonly kind: "link" }
  | { readonly kind: "sign-in" }
  | { readonly kind: "invitation"; readonly token: string; readonly email: boolean }
  | { readonly kind: "account"; readonly id: AccountDestinationId; readonly page?: SettingsPageId }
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
  if (path === LINK_CHILD_HREF) return { kind: "link" };
  if (path === SIGN_IN_HREF) return { kind: "sign-in" };
  const invite = path.match(/^\/parent\/invitation\/([^/]+)(\/email)?$/);
  if (invite) {
    let token = invite[1]!;
    try {
      token = decodeURIComponent(token);
    } catch {
      /* a malformed token is simply an unknown invitation */
    }
    return { kind: "invitation", token, email: Boolean(invite[2]) };
  }
  for (const destination of ACCOUNT_DESTINATIONS) {
    if (path === destination.href) return { kind: "account", id: destination.id };
  }
  const settings = path.match(/^\/parent\/settings\/([^/]+)$/);
  if (settings) {
    const page = (Object.keys(SETTINGS_PAGES) as SettingsPageId[]).find((id) => SETTINGS_PAGES[id].segment === settings[1]);
    return page ? { kind: "account", id: "settings", page } : { kind: "other" };
  }
  const match = path.match(/^\/parent\/children\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/);
  if (match) {
    let linkId = match[1]!;
    try {
      linkId = decodeURIComponent(linkId);
    } catch {
      /* a malformed id is simply an unknown link */
    }
    const segment = match[2] ?? "";
    // Under a child, Progress has subjects (1D.4), Results has results and Reports has periods
    // (1D.5), and the Student Plan page has steps (1D.3C); any other third segment is the portal's 404.
    if (match[3] !== undefined) {
      if (segment === getChildSection("progress").segment) return { kind: "child", linkId, section: "progress", subject: match[3] };
      if (segment === getChildSection("results").segment) return { kind: "child", linkId, section: "results", result: match[3] };
      if (segment === getChildSection("reports").segment) return { kind: "child", linkId, section: "reports", period: match[3] };
      const step = (Object.keys(PLAN_STEPS) as PlanStep[]).find((id) => PLAN_STEPS[id].segment === match[3]);
      return segment === CHILD_PAGES.plan.segment && step ? { kind: "child-page", linkId, page: "plan", step } : { kind: "other" };
    }
    const page = (Object.keys(CHILD_PAGES) as ChildPageId[]).find((id) => CHILD_PAGES[id].segment === segment);
    if (page) return { kind: "child-page", linkId, page };
    const section = CHILD_SECTIONS.find((item) => item.segment === segment)?.id ?? null;
    return { kind: "child", linkId, section };
  }
  return { kind: "other" };
}

/** Pages someone who is not signed in can open: sign-in and invitations. Everything else shows the entry (S1). */
export function isOpenWhileSignedOut(location: ParentLocation): boolean {
  return location.kind === "sign-in" || location.kind === "invitation";
}

/** The link id of the child a path is about (a section or one of their pages), or null. */
export function locationLinkId(location: ParentLocation): string | null {
  return location.kind === "child" || location.kind === "child-page" ? location.linkId : null;
}

/**
 * The same section or page for another child: switching keeps where you are (1D.1 §6). Part-way
 * through buying a plan (1D.3C), it opens the other child's Student Plan page: the choice and the
 * checkout stay with the child they were started for, never moved to another. On one subject's page
 * (1D.4), it opens the other child's Progress, and on one result or report (1D.5) the other child's
 * Results or Reports: a subject, a result, a period, a filter or any other query never follows to
 * another child.
 */
export function switchChildHref(pathname: string | null, nextLinkId: string): string {
  const location = parentLocation(pathname);
  if (location.kind === "child-page") return childPageHref(nextLinkId, location.page);
  return childHref(nextLinkId, location.kind === "child" && location.section ? location.section : "overview");
}

/** The page title's words: "Progress · Aisha · Parent / Guardian · PapaCambridge". */
export const PORTAL_NAME = "Parent / Guardian";

export function portalTitle(...parts: readonly string[]): string {
  return [...parts, PORTAL_NAME, "PapaCambridge"].join(" · ");
}
