import { parseCart, type PrototypeCartItem } from "./cart-model";
import { parsePlanSnapshot, type DemoPlanSnapshot } from "./plan-checkout";
import { isDemoEmail } from "@/data/commerce";
import { currentProductSlug } from "@/data/compiled-past-papers";
import { currentSolvedLineId } from "@/data/solved-past-papers";
import { currentWholeSubjectLineId } from "@/data/whole-subject-products";
import { currentCourseSlug } from "@/data/former-course-categories";
import { createTabStore, parseList, useTabStore } from "./tab-store";

/*
 * Demo-only state for Phase 1A.7 (accounts, already-owned scenario, demo order). Kept in this tab
 * (sessionStorage) and never sent anywhere. There is no real account, session, cookie, password
 * storage or entitlement: a "demo account" is a name and an example.com address in this tab, and
 * no password is ever stored, compared or transmitted.
 */

/* ---------- Demo account ---------- */

export interface DemoAccount {
  readonly name: string;
  readonly email: string;
  /** False after demo sign-up until the demo verification link is "opened". */
  readonly verified: boolean;
}

export const DEMO_ACCOUNT_KEY = "pc_demo_account_v1";

/** The ready-made synthetic student for "Use the demo account". */
export const SAMPLE_STUDENT: DemoAccount = { name: "Sample Student", email: "student@example.com", verified: true };

function parseAccount(raw: string): DemoAccount | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (
      value &&
      typeof value.name === "string" &&
      value.name.length <= 80 &&
      typeof value.email === "string" &&
      isDemoEmail(value.email) &&
      typeof value.verified === "boolean"
    ) {
      return { name: value.name, email: value.email, verified: value.verified };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const demoAccountStore = createTabStore<DemoAccount | null>(DEMO_ACCOUNT_KEY, parseAccount, (value) =>
  value ? JSON.stringify(value) : null,
);

export function useDemoAccount(): DemoAccount | null {
  return useTabStore(demoAccountStore, parseAccount);
}

/** Signed in for checkout purposes: a verified demo account. */
export function isSignedIn(account: DemoAccount | null): boolean {
  return Boolean(account?.verified);
}

/* ---------- Prototype scenario: items the demo account "already owns" ---------- */

export const DEMO_OWNED_KEY = "pc_demo_owned_v1";
const isString = (value: unknown): value is string => typeof value === "string" && value.length <= 200;
// Products saved before Compiled Past Papers had its name or before Solved Past Papers became Yearly and
// Topical Solved Past Papers, courses saved before the owner's three course categories, and Practice/Mock
// Papers' "All papers" lines from before they covered the whole subject, read under today's id.
const parseOwned = (raw: string) =>
  parseList(raw, isString, 50).map((id) => currentWholeSubjectLineId(currentCourseSlug(currentSolvedLineId(currentProductSlug(id)))));

export const demoOwnedStore = createTabStore<string[]>(DEMO_OWNED_KEY, parseOwned, (ids) =>
  ids.length ? JSON.stringify(ids) : null,
);

export function useDemoOwned(): readonly string[] {
  return useTabStore(demoOwnedStore, parseOwned);
}

/* ---------- Demo order (for the demo confirmation page) ---------- */

/** A demo checkout of the cart's lines. */
export interface DemoCartOrder {
  readonly kind?: "cart";
  readonly ref: string;
  readonly items: readonly PrototypeCartItem[];
  /** US cents (sample prices). */
  readonly total: number;
  /** The prototype's fixed "today" (never the device clock). */
  readonly date: string;
}

/** A demo checkout of a Student Plan (fixture environment only, Batch 5): no plan is activated. */
export interface DemoPlanOrder {
  readonly kind: "plan";
  readonly ref: string;
  readonly plan: DemoPlanSnapshot;
  readonly date: string;
}

export type DemoOrder = DemoCartOrder | DemoPlanOrder;

export const isPlanOrder = (order: DemoOrder): order is DemoPlanOrder => order.kind === "plan";

export const DEMO_ORDER_KEY = "pc_demo_order_v1";

const DEMO_REF = /^DEMO-[A-Z0-9]{3}-[A-Z0-9]{4}$/;

function parseOrder(raw: string): DemoOrder | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value.ref !== "string" || !DEMO_REF.test(value.ref) || typeof value.date !== "string") return null;
    if (value.kind === "plan") {
      const plan = parsePlanSnapshot(value.plan);
      return plan ? { kind: "plan", ref: value.ref, plan, date: value.date } : null;
    }
    if ((value.kind === undefined || value.kind === "cart") && typeof value.total === "number" && Array.isArray(value.items)) {
      // Lines saved before Batch 5 kept XTS sample prices: parseCart reads them as US dollars.
      const items = parseCart(JSON.stringify(value.items), { ordered: true });
      return items.length ? { ref: value.ref, items, total: value.total, date: value.date } : null;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const demoOrderStore = createTabStore<DemoOrder | null>(DEMO_ORDER_KEY, parseOrder, (value) =>
  value ? JSON.stringify(value) : null,
);

export function useDemoOrder(): DemoOrder | null {
  return useTabStore(demoOrderStore, parseOrder);
}
