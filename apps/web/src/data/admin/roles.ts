/**
 * Proposed staff roles (Phase 1C.1A, approved as a proposal by the owner on 12 Dec 2026; not final
 * roles). In the prototype they only drive a reviewer's role preview, which hides navigation and
 * dashboard queues to show what each role would see. They are never authorization: there is no staff
 * sign-in, and in production the server decides every permission (BLUEPRINT §3 and §6).
 */
export type StaffRoleId = "owner" | "editor" | "reviewer" | "support" | "commerce";

export interface StaffRole {
  readonly id: StaffRoleId;
  readonly label: string;
  /** What the role is for, in one line. */
  readonly summary: string;
  /** Works with educational content (sees content queues and activity). */
  readonly content: boolean;
  /** May create or edit content (editors and the owner). Reviewers review and publish only. */
  readonly creates: boolean;
}

export const STAFF_ROLES: readonly StaffRole[] = [
  { id: "owner", label: "Owner", summary: "Everything, including prices, staff and settings", content: true, creates: true },
  { id: "editor", label: "Content editor", summary: "Creates and edits content, then sends it for review", content: true, creates: true },
  { id: "reviewer", label: "Content reviewer", summary: "Checks keys, approves or asks for changes, publishes", content: true, creates: false },
  { id: "support", label: "Customer support", summary: "Looks up accounts and orders; no learning records", content: false, creates: false },
  { id: "commerce", label: "Commerce operator", summary: "Drafts plans and prices; the owner publishes them", content: false, creates: false },
];

export const DEFAULT_ROLE: StaffRoleId = "owner";

export function getRole(id: StaffRoleId): StaffRole {
  return STAFF_ROLES.find((role) => role.id === id) ?? STAFF_ROLES[0]!;
}

export function isRoleId(value: unknown): value is StaffRoleId {
  return typeof value === "string" && STAFF_ROLES.some((role) => role.id === value);
}

/** The labelled sample staff member the prototype shows. Not an account; nobody signs in. */
export const SAMPLE_STAFF = { name: "Prototype reviewer", initials: "PR" } as const;
