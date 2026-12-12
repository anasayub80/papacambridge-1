import { ADMIN_NAV, ADMIN_NAV_ITEMS, ADMIN_SETTINGS, activeAdminNavId, adminCrumbs, getNavItem, PLANNED_MODULES, previewShows } from "@/components/admin/nav-config";
import { attentionQueues, quickActions, recentActivity } from "@/data/admin/dashboard";
import { CONTENT_STATES, STATE_ORDER } from "@/data/admin/lifecycle";
import { formatSampleTime, sampleReviewItems } from "@/data/admin/review-items";
import { DEFAULT_FILTERS, filterQueue, needsCheck, queueHref, queueParams, readQueueFilters, tabCounts, QUEUE_TABS, type QueueFilters } from "@/data/admin/review-queue";
import { STAFF_ROLES, type StaffRoleId } from "@/data/admin/roles";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * The admin prototype's configuration and sample data (Phase 1C.1, approved 12 Dec 2026): one
 * navigation list with the approved labels, role previews that only hide, URL filters that
 * round-trip, dashboard counts that match the lists they open, and data that is plainly synthetic.
 */

const ROLES = STAFF_ROLES.map((role) => role.id);
const items = sampleReviewItems();

describe("admin navigation", () => {
  it("uses the approved groups and labels, with Settings in the account menu only", () => {
    expect(ADMIN_NAV.map((group) => group.title ?? null)).toEqual([null, "Content", "Students and sales", "Operations"]);
    expect(ADMIN_NAV.flatMap((group) => group.items.map((item) => item.label))).toEqual([
      "Dashboard",
      "Boards and syllabuses",
      "Past papers",
      "Question bank",
      "Notes and flashcards",
      "Videos and courses",
      "Mocks and practice",
      "Plans and products",
      "Students",
      "Orders and access",
      "Review and publishing",
      "Staff and permissions",
    ]);
    expect(ADMIN_NAV.flatMap((group) => group.items)).not.toContain(ADMIN_SETTINGS);
    expect(new Set(ADMIN_NAV_ITEMS.map((item) => item.id)).size).toBe(ADMIN_NAV_ITEMS.length);
    expect(new Set(ADMIN_NAV_ITEMS.map((item) => item.href)).size).toBe(ADMIN_NAV_ITEMS.length);
    for (const item of ADMIN_NAV_ITEMS) expect(item.href.startsWith("/admin"), item.id).toBe(true);
  });

  it("gives each unbuilt module a planned page whose route list matches", () => {
    const route = readFileSync(resolve(import.meta.dirname, "../app/admin/[module]/page.tsx"), "utf8");
    const listed = JSON.parse(route.match(/const MODULES = (\[[^\]]*\])/)![1]!) as string[];
    expect(listed).toEqual(PLANNED_MODULES.map((item) => item.id));
    for (const item of PLANNED_MODULES) {
      expect(item.planned!.phase, item.id).toMatch(/^1C\.\d+$/);
      expect(item.planned!.holds.length, item.id).toBeGreaterThan(0);
      expect(item.href, item.id).toBe(`/admin/${item.id}`);
    }
    // Built in 1C.1: the dashboard and the review queue have real pages, not planned ones.
    expect(getNavItem("dashboard").planned).toBeUndefined();
    expect(getNavItem("review").planned).toBeUndefined();
  });

  it("marks the branch a path belongs to and builds the breadcrumb", () => {
    expect(activeAdminNavId("/admin")).toBe("dashboard");
    expect(activeAdminNavId("/admin/")).toBe("dashboard");
    expect(activeAdminNavId("/admin/review?tab=all")).toBe("review");
    expect(activeAdminNavId("/admin/papers/P-1")).toBe("papers");
    expect(activeAdminNavId("/admin/reviewer")).toBeNull();
    expect(activeAdminNavId("/learn")).toBeNull();
    expect(adminCrumbs("/admin")).toEqual([{ label: "Dashboard" }]);
    expect(adminCrumbs("/admin/review")).toEqual([{ label: "Admin", href: "/admin" }, { label: "Review and publishing" }]);
    expect(adminCrumbs("/admin/nope")).toEqual([{ label: "Admin", href: "/admin" }, { label: "Not found" }]);
  });

  it("previews roles with least privilege: support sees no content, only the owner sees staff", () => {
    const shown = (role: StaffRoleId) => ADMIN_NAV_ITEMS.filter((item) => previewShows(item, role)).map((item) => item.id);
    expect(shown("owner")).toEqual(ADMIN_NAV_ITEMS.map((item) => item.id));
    for (const role of ROLES) {
      expect(shown(role), role).toContain("dashboard");
      expect(shown(role), role).toContain("settings");
      if (role !== "owner") expect(shown(role), role).not.toContain("staff");
    }
    for (const id of ["academics", "papers", "questions", "notes", "videos", "mocks", "review"] as const) {
      expect(shown("support"), id).not.toContain(id);
      expect(shown("commerce"), id).not.toContain(id);
      expect(shown("editor"), id).toContain(id);
      expect(shown("reviewer"), id).toContain(id);
    }
    expect(shown("support")).toEqual(expect.arrayContaining(["students", "orders"]));
    expect(shown("support")).not.toContain("catalog");
    expect(shown("commerce")).toEqual(expect.arrayContaining(["catalog", "orders"]));
    expect(shown("editor")).not.toContain("students");
  });
});

describe("review queue filters", () => {
  it("round-trips through the address bar and leaves defaults out", () => {
    expect(queueParams(DEFAULT_FILTERS)).toEqual(Object.fromEntries(Object.keys(queueParams(DEFAULT_FILTERS)).map((key) => [key, null])));
    expect(queueHref({})).toBe("/admin/review");
    const f: QueueFilters = { tab: "all", q: "energy", type: "deck", subject: "Physics 0625", check: "rights", sort: "title", dir: "desc", page: 2, per: 25 };
    const href = queueHref(f, "F-PHY-1292");
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/admin/review");
    expect(url.searchParams.get("item")).toBe("F-PHY-1292");
    expect(readQueueFilters(url.searchParams)).toEqual(f);
  });

  it("falls back to defaults for unknown or hostile values", () => {
    const params = new URLSearchParams({ tab: "secret", type: "<script>", subject: "Maths", check: "x", sort: "drop", dir: "up", page: "-3", per: "1000", q: "a".repeat(200) });
    const f = readQueueFilters(params);
    expect({ ...f, q: "" }).toEqual({ ...DEFAULT_FILTERS });
    expect(f.q).toHaveLength(80);
    // A non-default sort defaults to ascending.
    expect(readQueueFilters(new URLSearchParams({ sort: "title" })).dir).toBe("asc");
  });

  it("counts tabs from the same filter as the list, and checks only open items", () => {
    const f = { ...DEFAULT_FILTERS, type: "questions" as const };
    const counts = tabCounts(items, f);
    for (const tab of QUEUE_TABS) expect(counts[tab.value], tab.value).toBe(filterQueue(items, { ...f, tab: tab.value }).length);
    expect(counts.all).toBe(items.filter((item) => item.kind === "written" || item.kind === "mcq").length);
    for (const item of items) {
      if (item.state === "published" || item.state === "archived" || item.state === "superseded") {
        for (const check of ["key", "rights", "metadata", "chapters"] as const) expect(needsCheck(item, check), `${item.id} ${check}`).toBe(false);
      }
    }
  });

  it("sorts by the chosen column with a stable order", () => {
    const asc = filterQueue(items, { ...DEFAULT_FILTERS, tab: "all", sort: "title", dir: "asc", per: 50 });
    expect(asc.map((item) => item.title)).toEqual([...asc.map((item) => item.title)].sort((a, b) => a.localeCompare(b)));
    const desc = filterQueue(items, { ...DEFAULT_FILTERS, tab: "all", sort: "updated", dir: "desc" });
    for (let i = 1; i < desc.length; i += 1) expect(desc[i - 1]!.updated >= desc[i]!.updated).toBe(true);
    expect(filterQueue(items, { ...DEFAULT_FILTERS, tab: "all", q: "q-phy-1040" }).map((item) => item.id)).toEqual(["Q-PHY-1040"]);
  });
});

describe("admin dashboard data", () => {
  it("gives each queue the count of the list it opens", () => {
    for (const role of ROLES) {
      for (const queue of attentionQueues(items, role)) {
        const url = new URL(queue.href, "http://localhost");
        expect(url.pathname).toBe("/admin/review");
        expect(filterQueue(items, readQueueFilters(url.searchParams)).length, `${role} ${queue.id}`).toBe(queue.count);
      }
    }
    expect(attentionQueues(items, "support")).toEqual([]);
    expect(attentionQueues(items, "commerce")).toEqual([]);
  });

  it("offers few quick actions, each either a real page or an honest planned phase", () => {
    for (const role of ROLES) {
      const actions = quickActions(role, items);
      expect(actions.length, role).toBeLessThanOrEqual(4);
      for (const action of actions) {
        expect(Boolean(action.href) !== Boolean(action.phase), `${role} ${action.label}`).toBe(true);
        if (action.phase) expect(action.phase).toMatch(/^1C\.\d+$/);
      }
    }
    expect(quickActions("owner", items).map((action) => action.label)).toEqual(["Add past paper", "Create question", "Create revision note", "Add video"]);
    const next = quickActions("reviewer", items).find((action) => action.href);
    expect(next?.href).toMatch(/^\/admin\/review\?item=/);
  });

  it("lists recent activity from sample items without figures that could read as real", () => {
    const activity = recentActivity(items);
    expect(activity).toHaveLength(7);
    const text = JSON.stringify({ activity, queues: ROLES.map((role) => attentionQueues(items, role)), actions: ROLES.map((role) => quickActions(role, items)) });
    expect(text).not.toMatch(/revenue|conversion|growth|\$\d|USD|signups?|sales/i);
  });
});

describe("admin sample data", () => {
  it("is plainly synthetic and deterministic", () => {
    expect(sampleReviewItems()).toEqual(items);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    for (const item of items) {
      expect(item.editor, item.id).toMatch(/^Sample editor [A-Z]$/);
      expect(item.subject, item.id).toMatch(/^(Physics 0625|Biology 0610)$/);
      expect(STATE_ORDER, item.id).toContain(item.state);
    }
    for (const state of STATE_ORDER) expect(CONTENT_STATES[state].label.length).toBeGreaterThan(0);
    expect(new Set(items.map((item) => item.state))).toEqual(new Set(STATE_ORDER));
  });

  it("formats sample times without the clock or time zone", () => {
    expect(formatSampleTime("2026-12-12T09:30")).toBe("12 Dec, 09:30");
    expect(formatSampleTime("2026-01-03T00:05")).toBe("3 Jan, 00:05");
  });
});
