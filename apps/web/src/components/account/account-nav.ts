import { STUDENT_PLAN } from "@/data/pricing";
import { routes } from "@/lib/routes";

/*
 * Settings and account navigation (Phase 1B.10A), configuration only: the settings column on wide
 * screens, the overview's drill-down rows, the top bar's "where you are" and the account menu all
 * read it. Pro keeps its own route (/learn/pro, also in the main sidebar) and joins this list so the
 * account area reads as one place; orders and receipts live under Settings.
 */

export type AccountSectionId = "overview" | "account" | "security" | "study" | "appearance" | "orders" | "pro" | "guardians" | "privacy";

export interface AccountSection {
  readonly id: AccountSectionId;
  readonly label: string;
  /** The overview row's second line (the live value replaces it where there is one). */
  readonly sub: string;
  readonly href: string;
}

export interface AccountGroup {
  readonly id: string;
  readonly title: string | null;
  readonly items: readonly AccountSection[];
}

export const ACCOUNT_GROUPS: readonly AccountGroup[] = [
  { id: "start", title: null, items: [{ id: "overview", label: "Overview", sub: "Your account at a glance", href: routes.learnSettings() }] },
  {
    id: "account",
    title: "Account",
    items: [
      { id: "account", label: "Personal details", sub: "Display name and email", href: routes.learnSettings("account") },
      { id: "security", label: "Security", sub: "Password, sign-in methods and devices", href: routes.learnSettings("security") },
    ],
  },
  {
    id: "study",
    title: "Study",
    items: [
      { id: "study", label: "Study preferences", sub: "Board, qualification and subjects", href: routes.learnSettings("study") },
      { id: "appearance", label: "Appearance", sub: "Light, dark or system theme", href: routes.learnSettings("appearance") },
    ],
  },
  {
    id: "purchases",
    title: "Purchases",
    items: [
      { id: "orders", label: "Orders and receipts", sub: process.env.PC_FIXTURES === "1" ? "Sample order history" : "Your order history", href: routes.learnOrders() },
      { id: "pro", label: STUDENT_PLAN, sub: "Your plan and its last day", href: routes.learnPro() },
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    items: [{ id: "privacy", label: "Privacy and data", sub: "What this prototype keeps", href: routes.learnSettings("privacy") }],
  },
];

/** The sections every build has. */
export const ACCOUNT_SECTIONS: readonly AccountSection[] = ACCOUNT_GROUPS.flatMap((group) => group.items);

/**
 * Parents and guardians (Phase 1B.12B, SG1): the Privacy group's first item, only in builds with the
 * Parent / Guardian prototype (a default production build folds this to null, and the section's
 * routes answer 404 there). It stays out of ACCOUNT_GROUPS and ACCOUNT_SECTIONS, which list what every
 * build has; the settings column and the path lookup below add it.
 */
export const GUARDIANS_SECTION: AccountSection | null =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? { id: "guardians", label: "Parents and guardians", sub: "Who can see how your studies are going", href: routes.learnGuardians() }
    : null;

/** The settings column as this build shows it. */
export const ACCOUNT_NAV_GROUPS: readonly AccountGroup[] = GUARDIANS_SECTION
  ? ACCOUNT_GROUPS.map((group) => (group.id === "privacy" ? { ...group, items: [GUARDIANS_SECTION, ...group.items] } : group))
  : ACCOUNT_GROUPS;

const BUILD_SECTIONS: readonly AccountSection[] = ACCOUNT_NAV_GROUPS.flatMap((group) => group.items);

/** A section's label in this build (the top bar's "where you are"), or null. */
export function accountSectionLabel(id: AccountSectionId): string | null {
  return BUILD_SECTIONS.find((section) => section.id === id)?.label ?? null;
}

/** The section a path belongs to (orders includes an order and its receipt), or null outside the area. */
export function activeAccountSection(pathname: string | null): AccountSectionId | null {
  const path = (pathname ?? "").replace(/\/+$/, "") || "/";
  if (path === routes.learnSettings()) return "overview";
  for (const section of BUILD_SECTIONS) {
    if (section.id !== "overview" && (path === section.href || path.startsWith(`${section.href}/`))) return section.id;
  }
  return null;
}

/** The 1B.1 Settings page's anchors and the section each now lives in. */
export const LEGACY_SETTINGS_ANCHORS: Readonly<Record<string, AccountSectionId>> = {
  "set-appearance": "appearance",
  "set-study": "study",
  "set-account": "account",
};
