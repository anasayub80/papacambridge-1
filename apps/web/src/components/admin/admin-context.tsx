"use client";

import type { ContentState } from "@/data/admin/lifecycle";
import { sampleReviewItems, type AdminReviewItem } from "@/data/admin/review-items";
import { DEFAULT_ROLE, isRoleId, type StaffRoleId } from "@/data/admin/roles";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

/* ---------- Reviewer preview (this tab only): the proposed role and simulated section states ---------- */

/**
 * How the sample sections behave, for reviewing loading, failure and empty states:
 * - ready: everything loads;
 * - loading: every section shows its skeleton while the shell stays usable;
 * - error: the lists (recent activity, the review table) fail with a retry; the rest still works;
 * - empty: nothing is waiting anywhere.
 */
export type AdminDataFixture = "ready" | "loading" | "error" | "empty";
const DATA_FIXTURES: readonly AdminDataFixture[] = ["ready", "loading", "error", "empty"];

interface AdminPreview {
  readonly role: StaffRoleId;
  readonly data: AdminDataFixture;
}

const DEFAULT_PREVIEW: AdminPreview = { role: DEFAULT_ROLE, data: "ready" };

export function parsePreview(raw: string): AdminPreview {
  if (!raw) return DEFAULT_PREVIEW;
  try {
    const value = JSON.parse(raw) as Partial<AdminPreview>;
    return {
      role: isRoleId(value.role) ? value.role : DEFAULT_PREVIEW.role,
      data: DATA_FIXTURES.includes(value.data as AdminDataFixture) ? (value.data as AdminDataFixture) : DEFAULT_PREVIEW.data,
    };
  } catch {
    return DEFAULT_PREVIEW;
  }
}

/** Tab-only (sessionStorage) and separate from every learner store: the admin never reads the demo student. */
export const adminPreviewStore = createTabStore<AdminPreview>("pc_admin_preview_v1", parsePreview, (value) =>
  value.role === DEFAULT_PREVIEW.role && value.data === DEFAULT_PREVIEW.data ? null : JSON.stringify(value),
);

/* ---------- Desktop sidebar: expanded or rail (a display preference kept on this device) ---------- */

/** Same names as the pre-paint script in app/admin/layout.tsx. */
export const ADMIN_RAIL_KEY = "pc_admin_sidebar";
export const ADMIN_RAIL_ATTRIBUTE = "data-admin-rail";
const RAIL_EVENT = "pc:admin-sidebar";

const readRail = () => document.documentElement.hasAttribute(ADMIN_RAIL_ATTRIBUTE);
const subscribeRail = (callback: () => void) => {
  window.addEventListener(RAIL_EVENT, callback);
  return () => window.removeEventListener(RAIL_EVENT, callback);
};

/** [collapsed, toggle]. False on the server; the pre-paint script draws the saved rail before hydration. */
export function useAdminRail(): [boolean, () => void] {
  const rail = useSyncExternalStore(subscribeRail, readRail, () => false);
  const toggle = useCallback(() => {
    const next = !readRail();
    document.documentElement.toggleAttribute(ADMIN_RAIL_ATTRIBUTE, next);
    try {
      if (next) window.localStorage.setItem(ADMIN_RAIL_KEY, "rail");
      else window.localStorage.removeItem(ADMIN_RAIL_KEY);
    } catch {
      /* storage blocked: the rail still changes for this visit */
    }
    window.dispatchEvent(new Event(RAIL_EVENT));
  }, []);
  return [rail, toggle];
}

/**
 * After a client-side navigation into the admin the pre-paint script has not run: restore the saved
 * rail before the first paint of the shell.
 */
function useRestoreRail() {
  useLayoutEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_RAIL_KEY) === "rail";
      if (saved !== readRail()) {
        document.documentElement.toggleAttribute(ADMIN_RAIL_ATTRIBUTE, saved);
        window.dispatchEvent(new Event(RAIL_EVENT));
      }
    } catch {
      /* storage blocked: the sidebar stays expanded */
    }
  }, []);
}

/* ---------- Shell state ---------- */

interface AdminUi {
  readonly role: StaffRoleId;
  readonly data: AdminDataFixture;
  setPreview(next: Partial<AdminPreview>): void;
  readonly drawerOpen: boolean;
  setDrawerOpen(open: boolean): void;
  /** Sample review items. Prototype decisions change them in this page only; a reload restores them. */
  readonly items: readonly AdminReviewItem[];
  setItemState(id: string, state: ContentState): void;
  /** A short confirmation at the bottom of the screen ("… in this preview only"). */
  readonly toast: string | null;
  showToast(message: string): void;
}

const AdminContext = createContext<AdminUi | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  useRestoreRail();
  const preview = useTabStore(adminPreviewStore, parsePreview);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [items, setItems] = useState<AdminReviewItem[]>(sampleReviewItems);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const setPreview = useCallback((next: Partial<AdminPreview>) => {
    adminPreviewStore.update((current) => ({ ...current, ...next }));
  }, []);

  const setItemState = useCallback((id: string, state: ContentState) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, state, updated: "2026-12-12T12:00" } : item)));
  }, []);

  const value = useMemo<AdminUi>(
    () => ({ role: preview.role, data: preview.data, setPreview, drawerOpen, setDrawerOpen, items, setItemState, toast, showToast }),
    [preview.role, preview.data, setPreview, drawerOpen, items, setItemState, toast, showToast],
  );
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdminUi(): AdminUi {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdminUi must be used inside AdminProvider");
  return value;
}
