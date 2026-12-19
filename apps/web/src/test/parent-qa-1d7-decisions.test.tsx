import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ChildActivity } from "@/components/parent/child-activity";
import { ChildOverview } from "@/components/parent/child-overview";
import { ChildResults } from "@/components/parent/child-results";
import { applyLinkAction, type LinkState } from "@/components/parent/links";
import { childHref, planStepHref } from "@/components/parent/nav-config";
import { guardianNotifications, unreadCount } from "@/components/parent/notifications";
import { guardianView, PARENT_PREVIEW_KEY, type GuardianScenario } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { ParentPlanBuy } from "@/components/parent/plan-buy";
import { ACTIVITY_SOURCE, ALL_CATEGORIES, finishedKindShown, scopeRecord, SHARE_CATEGORIES, weekStartOf } from "@/components/parent/sharing";
import { StudentSim } from "@/components/parent/student-sim";
import { AppProviders } from "@/components/providers";
import type { ActivityKind, ChildRecord, ShareCategory } from "@/data/parent/model";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { addDays, formatDay } from "@/lib/calendar-date";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Phase 1D.7, the owner's decisions on batches C to E (18 Dec 2026): the child's name identifiable at every
 * width (PQA-005), names that start with what they show (PQA-015), the parent flow's own step names
 * (PQA-016), one notification row per child per day (PQA-010), and no hidden sharing category showing
 * through another one's lists, counts, dates, labels or notifications. Synthetic family only.
 */

const nav = vi.hoisted(() => ({ pathname: "/parent", search: "", push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PARENT_CSS = readFileSync(resolve(SRC, "components/parent/parent.css"), "utf8");
const byName = (name: string) => SAMPLE_FAMILY.children.find((child) => child.name === name)!;
const AISHA = byName("Aisha");
const ADDRESS = SAMPLE_FAMILY.guardian.address;
const RECORDS = Object.entries(SAMPLE_FAMILY.records).filter((entry): entry is [string, ChildRecord] => entry[1] !== null);
const COMBOS: ShareCategory[][] = Array.from({ length: 32 }, (_, mask) => ALL_CATEGORIES.filter((_, bit) => mask & (1 << bit)));
const isMonday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() === 1;

function preview(scenario: GuardianScenario) {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections: "ready" }));
}

function renderPortal(pathname: string, page: ReactNode, search = "") {
  nav.pathname = pathname;
  nav.search = search;
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

function linksOf(scenario: GuardianScenario): LinkState {
  const view = guardianView(SAMPLE_FAMILY, scenario);
  if (view.status !== "signed-in") throw new Error(`${scenario} is not signed in`);
  return view;
}

/** The categories off, as the student's side would turn them off while the page is open. */
async function stopSharing(...categories: ShareCategory[]) {
  const side = await screen.findByRole("complementary", { name: "Simulate the student’s side" });
  for (const category of categories) {
    const box = within(side).getByRole("checkbox", { name: SHARE_CATEGORIES.find((item) => item.id === category)!.label });
    await act(async () => {
      fireEvent.click(box);
    });
    await waitFor(() => expect(box).not.toBeChecked());
  }
}

beforeEach(() => {
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PQA-005: the child's name stays identifiable at every width", () => {
  it("lets a long name take a second line in the switcher on tablets and phones before it is cut", () => {
    const tablets = PARENT_CSS.slice(PARENT_CSS.indexOf("@media (max-width: 880px)"));
    const block = tablets.slice(0, tablets.indexOf("\n  }") + 4);
    expect(block).toMatch(/\.gd-switch__name\s*\{[^}]*-webkit-line-clamp:\s*2;[^}]*white-space:\s*normal;/);
    // The button stays one row high: two lines of 18px fit its 40px.
    expect(block).toMatch(/\.gd-switch__name\s*\{[^}]*line-height:\s*18px;/);
    expect(PARENT_CSS).toMatch(/\.gd-switch \{[^}]*height: 40px;/);
  });
});

describe("PQA-015: accessible names that start with the words on screen (WCAG 2.5.3)", () => {
  const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  it("names the switcher and the account menu by what they show first", async () => {
    preview("two-children");
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    const switcher = await screen.findByRole("button", { name: "Aisha, CAIE IGCSE, switch child" });
    const account = screen.getByRole("button", { name: "SM, account menu, Sam Morgan, sample guardian" });
    for (const button of [switcher, account]) {
      expect(words(button.getAttribute("aria-label")!).startsWith(words(button.textContent!))).toBe(true);
    }
    expect(switcher.textContent).toBe("Aisha CAIE · IGCSE");
  });
});

describe("PQA-016: the parent Buy flow names its own steps", () => {
  it("asks for the subject's variants on the Add-ons step, never a Subjects step it doesn't have", async () => {
    preview("two-children");
    renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, "plan=plus&step=review&subject=biology-0610");
    expect(await screen.findByText(/Choose the variants and answer the questions for this subject on the Add-ons step\./)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Subjects step/);
  });
});

describe("PQA-010: one notification row per child per day", () => {
  it("makes five changes to what Aisha shares one row, marked read together, that never says how many", () => {
    let links = linksOf("two-children");
    const sets: ShareCategory[][] = [["practice"], ["practice", "results"], ["results"], [...ALL_CATEGORIES], ["results", "days"]];
    for (const shared of sets) links = applyLinkAction(links, { type: "student-share", linkId: AISHA.id, shared }, SAMPLE_FAMILY).state;
    const items = guardianNotifications({ links, address: ADDRESS, account: ADDRESS, family: SAMPLE_FAMILY });
    const rows = items.filter((item) => item.kind === "sharing-changed");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.covers).toHaveLength(5);
    expect(rows[0]!.day).toBe(SAMPLE_FAMILY.asOf);
    expect(`${rows[0]!.title} ${rows[0]!.body}`).not.toMatch(/\d|times|changes/);
    expect(rows[0]!.child?.name).toBe("Aisha");
    const before = unreadCount(items);
    const read = guardianNotifications({ links, address: ADDRESS, account: ADDRESS, family: SAMPLE_FAMILY, readIds: new Set(rows[0]!.covers) });
    expect(unreadCount(read)).toBe(before - 1);
    // One more change the same day makes the row unread again, still one row.
    const again = applyLinkAction(links, { type: "student-share", linkId: AISHA.id, shared: ["days"] }, SAMPLE_FAMILY).state;
    const later = guardianNotifications({ links: again, address: ADDRESS, account: ADDRESS, family: SAMPLE_FAMILY, readIds: new Set(rows[0]!.covers) });
    expect(later.filter((item) => item.kind === "sharing-changed")).toHaveLength(1);
    expect(later.find((item) => item.kind === "sharing-changed")!.read).toBe(false);
  });

  it("orders a day's rows child by child, rows about no child last", () => {
    const items = guardianNotifications({ links: linksOf("two-children"), address: ADDRESS, account: ADDRESS, family: SAMPLE_FAMILY });
    const days = new Map<string, (string | null)[]>();
    for (const item of items) days.set(item.day, [...(days.get(item.day) ?? []), item.child?.name ?? null]);
    for (const names of days.values()) {
      const named = names.filter((name): name is string => name !== null);
      expect(named).toEqual([...named].sort((a, b) => a.localeCompare(b)));
      expect(names.slice(named.length).every((name) => name === null)).toBe(true);
    }
  });
});

/**
 * The same record with what each HIDDEN category could otherwise be read from changed: the days of results and
 * finished items within their week (study days), and the finished items and weekly counts of a hidden category's
 * own kinds (results, practice, course progress).
 */
function alterDerived(record: ChildRecord, hidden: ReadonlySet<ShareCategory>): ChildRecord {
  const shift = (day: string) => addDays(weekStartOf(day), isMonday(day) ? 3 : 0);
  const extra: Partial<Record<ShareCategory, ActivityKind>> = { results: "mock", practice: "mcq", completion: "video" };
  const added = Object.entries(extra)
    .filter(([category]) => hidden.has(category as ShareCategory))
    .map(([, kind]) => ({ day: record.week.start, kind: kind!, text: `QA ${kind} only its own category may show` }));
  return {
    ...record,
    results: hidden.has("days") ? record.results.map((result) => ({ ...result, day: shift(result.day) })) : record.results,
    activity: [...(hidden.has("days") ? record.activity.map((item) => ({ ...item, day: shift(item.day) })) : record.activity), ...added],
    ...(record.earlier
      ? {
          earlier: record.earlier.map((week) => ({
            ...week,
            // A hidden category's own kinds get more (shared kinds are left exactly as they were).
            finished: {
              ...week.finished,
              ...Object.fromEntries((Object.keys(ACTIVITY_SOURCE) as ActivityKind[]).filter((kind) => hidden.has(ACTIVITY_SOURCE[kind])).map((kind) => [kind, (week.finished[kind] ?? 0) + 4])),
            },
          })),
        }
      : {}),
  };
}

describe("a hidden category never shows through another one (owner decision, 18 Dec 2026)", () => {
  for (const shared of COMBOS) {
    const hidden = new Set(ALL_CATEGORIES.filter((category) => !shared.includes(category)));
    it(`shares [${shared.join(",") || "nothing"}]: what the guardian receives can't change with the hidden categories' traces`, () => {
      for (const [linkId, record] of RECORDS) {
        const scoped = scopeRecord(record, hidden)!;
        expect(scopeRecord(alterDerived(record, hidden), hidden), linkId).toEqual(scoped);
        for (const item of scoped.activity) expect(finishedKindShown(item.kind, hidden)).toBe(true);
        if (hidden.has("days")) {
          for (const dated of [...scoped.results, ...scoped.activity]) {
            expect(isMonday(dated.day)).toBe(true);
            expect(dated.weekOnly).toBe(true);
          }
        } else {
          expect(scoped.results.every((result) => !result.weekOnly)).toBe(true);
        }
      }
    });
  }

  it("writes a result's week, never its day, when study days aren't shared", async () => {
    preview("two-children");
    renderPortal(childHref(AISHA.id, "results"), <>
      <div data-testid="page"><ChildResults linkId={AISHA.id} /></div>
      <StudentSim linkId={AISHA.id} />
    </>);
    await stopSharing("days");
    const text = screen.getByTestId("page").textContent!;
    expect(text).toMatch(/week of \d{1,2} \w+ 2026/);
    for (const result of SAMPLE_FAMILY.records[AISHA.id]!.results.filter((item) => !isMonday(item.day))) expect(text).not.toContain(formatDay(result.day));
  });

  it("counts only the finished kinds whose own category is shared, and says the others aren't shared", async () => {
    preview("two-children");
    renderPortal(childHref(AISHA.id, "activity"), <>
      <div data-testid="page"><ChildActivity linkId={AISHA.id} /></div>
      <StudentSim linkId={AISHA.id} />
    </>);
    await stopSharing("completion", "practice");
    const finished = screen.getByRole("region", { name: "Finished each week" });
    expect(finished.textContent).not.toMatch(/Video learning|Topic notes completed|MCQ practice|Written question practice/);
    expect([...finished.querySelectorAll(".gd-ns")].map((note) => note.textContent)).toEqual([
      "Question practice: not shared. Aisha chooses what to share with you.",
      "Videos and topic notes: not shared. Aisha chooses what to share with you.",
    ]);
    // The table and the chart's spoken summary count the shared kinds only.
    const label = finished.querySelector("[role=img]")?.getAttribute("aria-label") ?? "";
    const record = scopeRecord(SAMPLE_FAMILY.records[AISHA.id]!, new Set<ShareCategory>(["completion", "practice"]))!;
    expect(label).toContain(`This week, week of ${formatDay(record.week.start)}, ${record.activity.length}`);
  });
});
