import { STUDENT_PLAN } from "@/data/pricing";
import { routes } from "@/lib/routes";

/*
 * Settings and account navigation (Phase 1B.10A), configuration only: the settings column on wide
 * screens, the overview's drill-down rows, the top bar's "where you are" and the account menu all
 * read it. Pro keeps its own route (/learn/pro, also in the main sidebar) and joins this list so the
 * account area reads as one place; orders and receipts live under Settings.
 */

export type AccountSectionId = "overview" | "account" | "security" | "study" | "appearance" | "orders" | "pro" | "privacy";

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

export const ACCOUNT_SECTIONS: readonly AccountSection[] = ACCOUNT_GROUPS.flatMap((group) => group.items);

/** The section a path belongs to (orders includes an order and its receipt), or null outside the area. */
export function activeAccountSection(pathname: string | null): AccountSectionId | null {
  const path = (pathname ?? "").replace(/\/+$/, "") || "/";
  if (path === routes.learnSettings()) return "overview";
  for (const section of ACCOUNT_SECTIONS) {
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
