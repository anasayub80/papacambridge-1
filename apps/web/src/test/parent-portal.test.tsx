import { ChildOverview } from "@/components/parent/child-overview";
import { ChildProgress } from "@/components/parent/child-progress";
import { ACCOUNT_DESTINATIONS, CHILD_SECTIONS, childHref, parentLocation, switchChildHref } from "@/components/parent/nav-config";
import { attentionTopics, changeFromEarlier, subjectView, summarySentence } from "@/components/parent/overview-model";
import { guardianView, PARENT_PREVIEW_KEY, parsePreview, SCENARIOS, type GuardianScenario, type SectionMode } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { usePortalTitle } from "@/components/parent/parts";
import { PortalHome } from "@/components/parent/portal-home";
import { AppProviders } from "@/components/providers";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { isParentPath } from "@/lib/parent-paths";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The Parent / Guardian Portal prototype (Phase 1D.2): the shell and its navigation, the child
 * switcher, the portal home's states, the child overview and its sections that load and fail on
 * their own, the non-disclosing "not available" state and the account destinations. Synthetic
 * family only (PC_FIXTURES=1 in tests; stubbed to "0" for the ordinary experience).
 */

const nav = vi.hoisted(() => ({ pathname: "/parent", push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const [AISHA, LEO, MAYA] = SAMPLE_FAMILY.children as [(typeof SAMPLE_FAMILY.children)[0], (typeof SAMPLE_FAMILY.children)[0], (typeof SAMPLE_FAMILY.children)[0]];

function preview(scenario: GuardianScenario, sections: SectionMode = "ready") {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections }));
}

function renderPortal(pathname: string, page: ReactNode) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

const sectionTitles = () => screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("portal paths and navigation config", () => {
  it("hides the public header and footer and leaves the main landmark to the portal shell", () => {
    expect(isParentPath("/parent")).toBe(true);
    expect(isParentPath("/parent/children/lk-7f3a9c2e/progress")).toBe(true);
    expect(isParentPath("/parents")).toBe(false);
    expect(isParentPath("/learn")).toBe(false);
    nav.pathname = "/parent";
    const { container } = render(
      <>
        <SiteChrome>
          <header>public header</header>
        </SiteChrome>
        <SiteMain>
          <p>page</p>
        </SiteMain>
      </>,
    );
    expect(screen.queryByText("public header")).not.toBeInTheDocument();
    expect(container.querySelector("main")).toBeNull();
  });

  it("names the approved sections, in order, with no Analytics", () => {
    expect(CHILD_SECTIONS.map((section) => section.label)).toEqual(["Overview", "Progress", "Results", "Activity", "Reports"]);
    expect(JSON.stringify(CHILD_SECTIONS)).not.toMatch(/Analytics|Dashboard|Exam Performance/);
    // Since 1D.5 every child section is built, and since 1D.6 nothing in the nav config is planned.
    expect(CHILD_SECTIONS.every((section) => !("planned" in section))).toBe(true);
  });

  it("keeps the child in the path and the section when switching child", () => {
    expect(childHref(AISHA.id)).toBe(`/parent/children/${AISHA.id}`);
    expect(childHref(AISHA.id, "results")).toBe(`/parent/children/${AISHA.id}/results`);
    expect(parentLocation(`/parent/children/${AISHA.id}/progress`)).toEqual({ kind: "child", linkId: AISHA.id, section: "progress" });
    expect(parentLocation(`/parent/children/${AISHA.id}/nope`)).toEqual({ kind: "child", linkId: AISHA.id, section: null });
    expect(parentLocation("/parent/settings")).toEqual({ kind: "account", id: "settings" });
    expect(parentLocation("/parent/whatever")).toEqual({ kind: "other" });
    expect(switchChildHref(`/parent/children/${AISHA.id}/progress`, LEO.id)).toBe(`/parent/children/${LEO.id}/progress`);
    expect(switchChildHref("/parent/children", LEO.id)).toBe(`/parent/children/${LEO.id}`);
    // One subject (1D.4): Progress stays current; switching child keeps the section, never the subject or a filter.
    expect(parentLocation(`/parent/children/${AISHA.id}/progress/physics-0625`)).toEqual({ kind: "child", linkId: AISHA.id, section: "progress", subject: "physics-0625" });
    expect(switchChildHref(`/parent/children/${AISHA.id}/progress/physics-0625?show=needs-practice`, LEO.id)).toBe(`/parent/children/${LEO.id}/progress`);
    // One result and one report period (1D.5): the section stays current; a switch never carries the result, period or filters.
    expect(parentLocation(`/parent/children/${AISHA.id}/results/rs-41a`)).toEqual({ kind: "child", linkId: AISHA.id, section: "results", result: "rs-41a" });
    expect(parentLocation(`/parent/children/${AISHA.id}/reports/last-4-weeks`)).toEqual({ kind: "child", linkId: AISHA.id, section: "reports", period: "last-4-weeks" });
    expect(switchChildHref(`/parent/children/${AISHA.id}/results/rs-41a`, LEO.id)).toBe(`/parent/children/${LEO.id}/results`);
    expect(switchChildHref(`/parent/children/${AISHA.id}/results?subject=physics-0625&type=mock`, LEO.id)).toBe(`/parent/children/${LEO.id}/results`);
    expect(switchChildHref(`/parent/children/${AISHA.id}/reports/last-8-weeks`, LEO.id)).toBe(`/parent/children/${LEO.id}/reports`);
  });
});

describe("scenarios", () => {
  it("builds each reviewer scenario from the sample family", () => {
    const view = (scenario: GuardianScenario) => guardianView(SAMPLE_FAMILY, scenario);
    expect(view("signed-out").status).toBe("signed-out");
    expect(view("no-children").linked).toEqual([]);
    expect(view("pending").pending.map((request) => request.address)).toEqual(["j.sample@example.com"]);
    expect(view("one-child").linked.map((child) => child.name)).toEqual(["Aisha"]);
    expect(view("two-children").linked.map((child) => child.name)).toEqual(["Aisha", "Leo"]);
    expect(view("no-study").linked.map((child) => child.name)).toEqual(["Maya"]);
    expect(view("ended").linked.map((child) => child.name)).toEqual(["Aisha"]);
    expect(view("ended").ended.map((link) => link.name)).toEqual(["Leo"]);
    expect(guardianView(null, "two-children").status).toBe("signed-out");
    expect(view("all-states").linked.map((child) => child.name)).toEqual(["Aisha", "Maya"]);
    expect(view("all-states").pending.map((request) => request.address)).toEqual(["j.sample@example.com"]);
    expect(view("all-states").notAccepted.map((request) => request.address)).toEqual(["r.sample@example.com"]);
    expect(view("all-states").ended.map((link) => link.name)).toEqual(["Leo"]);
    expect(view("shares-less").sharing).toEqual({ [AISHA.id]: ["practice", "days"] });
    expect(view("shares-nothing").linked.map((child) => child.name)).toEqual(["Aisha", "Leo"]);
    expect(view("shares-nothing").sharing).toEqual({ [AISHA.id]: [] });
    expect(view("one-subject").linked.map((child) => [child.name, child.subjects.length])).toEqual([["Noor", 1]]);
    expect(view("no-subjects").linked.map((child) => [child.name, child.subjects.length])).toEqual([["Kofi", 0]]);
    expect(SCENARIOS).toHaveLength(12);
  });

  it("ignores a saved scenario outside the fixture environment", () => {
    const raw = JSON.stringify({ scenario: "no-children", sections: "error" });
    expect(parsePreview(raw)).toEqual({ scenario: "no-children", sections: "error" });
    vi.stubEnv("PC_FIXTURES", "0");
    expect(parsePreview(raw)).toEqual({ scenario: "two-children", sections: "ready" });
  });
});

describe("overview figures use the student's own rules", () => {
  const aisha = SAMPLE_FAMILY.records[AISHA.id]!;

  it("places topics with the 1B.9 categories and lists at most three that may need attention", () => {
    const physics = subjectView(aisha.subjects[1]!);
    expect(physics.mix).toEqual([
      { category: "needs-practice", topics: 2 },
      { category: "developing", topics: 1 },
      { category: "stronger", topics: 1 },
      { category: "insufficient", topics: 2 },
    ]);
    expect(attentionTopics(aisha).map((topic) => topic.name)).toEqual(["Electricity and magnetism", "Waves", "Stoichiometry"]);
    expect(summarySentence(aisha)).toBe("Studied on 3 days this week. 3 topics may need attention.");
  });

  it("compares a mock with its earlier attempt within one marking source only", () => {
    expect(changeFromEarlier(aisha.results[0]!, aisha.results)).toMatchObject({ source: "answer key", delta: 5 });
    // The Maths mock has no earlier attempt; the Chemistry test's earlier attempt had different questions.
    expect(changeFromEarlier(aisha.results[1]!, aisha.results)).toBeNull();
    expect(changeFromEarlier(aisha.results[2]!, aisha.results)).toBeNull();
  });
});

describe("the portal shell", () => {
  it("has its own top bar, one main landmark, the section row and no public chrome", async () => {
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main-content");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByText("Parent / Guardian")).toBeInTheDocument();
    expect(within(bar).getByRole("link", { name: "PapaCambridge Parent / Guardian home" })).toHaveAttribute("href", "/parent");
    expect(await within(bar).findByRole("button", { name: "Child: Aisha, CAIE IGCSE. Switch child" })).toBeInTheDocument();
    // The bell names its unread count (1D.6): two results and an invitation since the sample's last read.
    expect(await within(bar).findByRole("link", { name: "Notifications, 3 unread" })).toHaveAttribute("href", "/parent/notifications");
    expect(within(bar).getByRole("button", { name: "Account menu, Sam Morgan, sample guardian" })).toBeInTheDocument();
    // No board picker, cart, search or sidebar.
    expect(screen.queryByRole("button", { name: /board/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /cart/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    const sections = screen.getByRole("navigation", { name: "Aisha: sections" });
    expect(within(sections).getAllByRole("link").map((link) => link.textContent)).toEqual(["Overview", "Progress", "Results", "Activity", "Reports"]);
    expect(within(sections).getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(within(sections).getByRole("link", { name: "Progress" })).not.toHaveAttribute("aria-current");
  });

  it("switches child from the switcher and keeps the section", async () => {
    renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    fireEvent.click(await screen.findByRole("button", { name: "Child: Aisha, CAIE IGCSE. Switch child" }));
    const leo = await screen.findByRole("menuitem", { name: /Leo/ });
    expect(within(leo).getByText("CAIE · A Level")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /All children/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Manage children/ })).not.toHaveTextContent("Planned");
    fireEvent.click(leo);
    expect(nav.push).toHaveBeenCalledWith(`/parent/children/${LEO.id}/progress`);
  });

  it("offers Children, Settings, the three themes and Sign out in the account menu", async () => {
    renderPortal("/parent", <p>home</p>);
    fireEvent.click(await screen.findByRole("button", { name: "Account menu, Sam Morgan, sample guardian" }));
    expect(await screen.findByText("Sample guardian, not a sign-in")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Children/ })).not.toHaveTextContent("Planned");
    expect(screen.getByRole("menuitem", { name: /Settings/ })).not.toHaveTextContent("Planned");
    expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["System", "Light", "Dark"]);
    expect(screen.getByRole("menuitem", { name: "Sign out" })).not.toHaveAttribute("aria-disabled");
    fireEvent.click(screen.getByRole("menuitem", { name: /Settings/ }));
    expect(nav.push).toHaveBeenCalledWith("/parent/settings");
  });

  it("signs out to the entry screen, in this tab only (1D.3B)", async () => {
    renderPortal("/parent", <PortalHome />);
    fireEvent.click(await screen.findByRole("button", { name: "Account menu, Sam Morgan, sample guardian" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/parent/sign-in");
    expect(document.body.textContent).not.toMatch(/Aisha|Leo|Maya/);
  });

  it("shows the reviewer scenarios only with fixtures in development, otherwise a plain label", async () => {
    renderPortal("/parent", <p>home</p>);
    expect(await screen.findByRole("button", { name: "Prototype: guardian scenarios" })).toBeInTheDocument();
  });
});

describe("the portal home", () => {
  it("shows children at a glance for two or more, each row loading on its own", async () => {
    renderPortal("/parent", <PortalHome />);
    const list = await screen.findByRole("list", { name: "Linked children" });
    expect(screen.getByRole("heading", { level: 1, name: "Your children" })).toBeInTheDocument();
    const rows = [...list.querySelectorAll<HTMLElement>(":scope > li")];
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole("link", { name: "Aisha" })).toHaveAttribute("href", childHref(AISHA.id));
    expect(within(rows[0]!).getByText("3 days with study this week")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("3 topics may need attention")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("No topics flagged for attention")).toBeInTheDocument();
    expect(screen.getAllByText("Sample data").length).toBeGreaterThan(0);
  });

  it("opens the only child's overview when there is one", async () => {
    preview("one-child");
    renderPortal("/parent", <PortalHome />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(childHref(AISHA.id)));
  });

  it("asks a new guardian to link a child, and opens Link a child", async () => {
    preview("no-children");
    renderPortal("/parent", <PortalHome />);
    expect(await screen.findByRole("heading", { level: 1, name: "Link your child to get started" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Link your child" })).toHaveAttribute("href", "/parent/children/link");
    expect(screen.queryByText(/Planned · /)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How linking works" })).toBeInTheDocument();
    expect(screen.getByText(/Knowing their email address is never enough/)).toBeInTheDocument();
    // Each step is a two-column grid (number, text): its words must sit in one element, or each
    // loose text run becomes a grid item of its own in the 28px number column.
    for (const step of screen.getAllByRole("listitem").filter((li) => li.closest(".gd-steps"))) {
      expect([...step.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())).toHaveLength(0);
      expect(step.children).toHaveLength(1);
    }
    expect(await screen.findByRole("button", { name: "No children linked. Choose a child" })).toBeInTheDocument();
  });

  it("shows a waiting request by the address typed, never a name", async () => {
    preview("pending");
    renderPortal("/parent", <PortalHome />);
    expect(await screen.findByText("A request is waiting for a response")).toBeInTheDocument();
    expect(screen.getByText(/Sent to j\.sample@example\.com on 12 December 2026/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Waiting for your child" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss: A request is waiting for a response" }));
    expect(screen.queryByText("A request is waiting for a response")).not.toBeInTheDocument();
  });

  it("is the signed-out entry without fixtures: no sample guardian, switcher or scenarios", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    renderPortal("/parent", <PortalHome />);
    expect(screen.getByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/parent/sign-in");
    expect(screen.getByText("With a one-time code sent to your email. There’s no password.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What guardians see" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Switch child|Choose a child/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Account menu/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Prototype: guardian scenarios" })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Aisha|Leo|Maya|Sam Morgan/);
  });

  it("shows the signed-out entry for the signed-out scenario on every portal page", async () => {
    preview("signed-out");
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /sections/ })).not.toBeInTheDocument();
  });
});

describe("the child overview", () => {
  it("follows the approved order and matrix, without exams, grades, times or merged marks", async () => {
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Aisha" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByText("CAIE · IGCSE")).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["This week", "Subjects", "May need attention", "Recent results", "Recent activity"]);
    expect(screen.getByText("Studied on 3 days this week. 3 topics may need attention.")).toBeInTheDocument();
    expect(screen.getByText("30 by answer key · 16 self-marked")).toBeInTheDocument();
    expect(screen.getByText("Studied on Monday, Tuesday, Thursday.")).toBeInTheDocument();
    // Categories are words, the student's own.
    expect(screen.getAllByText("Needs practice").length).toBeGreaterThan(0);
    expect(screen.getByText("2 Needs practice · 1 Developing · 1 Stronger · 2 Not enough practice yet")).toBeInTheDocument();
    // Results keep the marking sources apart.
    const results = screen.getByRole("region", { name: "Recent results" });
    expect(within(results).getByText("Physics 0625 · Paper 2 mock")).toBeInTheDocument();
    const custom = within(results).getByText("Chemistry 0620 · Custom test: Stoichiometry").closest("li")!;
    expect(within(custom).getByText(/Answer key:/)).toBeInTheDocument();
    expect(within(custom).getByText(/Self-marked:/)).toBeInTheDocument();
    expect(within(results).getByText(/Up 5 marks from the earlier attempt of this mock \(26 of 40, answer key, 26 November 2026\)/)).toBeInTheDocument();
    // Activity by day, at most five items.
    const activity = screen.getByRole("region", { name: "Recent activity" });
    expect(within(activity).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Thursday 10 December 2026", "Tuesday 8 December 2026", "Monday 7 December 2026"]);
    expect(within(activity).getAllByRole("listitem").filter((item) => !item.querySelector("h3"))).toHaveLength(5);
    const text = document.body.textContent!;
    expect(text).not.toMatch(/Upcoming exam|predicted grade|Grade [A-U]\b|\b\d{1,2}:\d{2}\b|minutes|hours|online now|last seen|ranked|average student/i);
    expect(text).not.toMatch(/Student Plan|Upgrade|locked/i);
    expect(screen.getByText(/Practice on PapaCambridge, not official, predicted or exam board grades\./)).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_FAMILY.note)).toBeInTheDocument();
  });

  it("reveals each subject's topics on request", async () => {
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    const subjects = await screen.findByRole("region", { name: "Subjects" });
    const disclosure = within(subjects).getByText("6 topics", { exact: false }).closest("details")!;
    expect(disclosure).not.toHaveAttribute("open");
    expect(within(disclosure).getByText("Electricity and magnetism")).toBeInTheDocument();
    expect(within(disclosure).getByText("Answer key: 5 of 14 marks, 6 questions · Self-marked: 3 of 8 marks, 2 questions")).toBeInTheDocument();
  });

  it("says no study is recorded yet instead of showing zeros", async () => {
    preview("no-study");
    renderPortal(childHref(MAYA.id), <ChildOverview linkId={MAYA.id} />);
    expect(await screen.findByText("No study recorded yet")).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["This week", "Subjects"]);
    expect(screen.getAllByText("No practice yet")).toHaveLength(2);
    expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
  });

  it("keeps the shell usable while every section loads", async () => {
    preview("two-children", "loading");
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Aisha" })).toBeInTheDocument();
    expect(screen.getAllByRole("status", { name: /^Loading / }).length).toBe(5);
    expect(screen.getByRole("navigation", { name: "Aisha: sections" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Child: Aisha, CAIE IGCSE. Switch child" })).toBeEnabled();
  });

  it("fails some sections on their own and loads them on Try again", async () => {
    preview("two-children", "error");
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    const subjects = await screen.findByRole("region", { name: "Subjects" });
    expect(within(subjects).getByRole("alert")).toHaveTextContent("Subjects didn’t load. The rest of the page still works.");
    expect(within(screen.getByRole("region", { name: "Recent results" })).getByRole("alert")).toBeInTheDocument();
    // The others are unaffected.
    expect(within(screen.getByRole("region", { name: "This week" })).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Recent activity" })).getByText("Thursday 10 December 2026")).toBeInTheDocument();
    fireEvent.click(within(subjects).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(within(subjects).queryByRole("alert")).not.toBeInTheDocument());
    expect(within(subjects).getAllByText(/^Questions marked:/)).toHaveLength(3);
    await waitFor(() => expect(within(subjects).getByRole("heading", { level: 2, name: "Subjects" })).toHaveFocus());
  });

  it("fails one child's row on the home page while the other loads", async () => {
    preview("two-children", "error");
    renderPortal("/parent", <PortalHome />);
    expect(await screen.findByText("Leo’s summary didn’t load.")).toBeInTheDocument();
    expect(screen.getByText("3 days with study this week")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("2 days with study this week")).toBeInTheDocument();
  });
});

describe("access that ended, unknown links and planned destinations", () => {
  it("shows one non-disclosing state for an ended, unknown or foreign link, with no section row", async () => {
    preview("ended");
    const ended = renderPortal(childHref(LEO.id), <ChildOverview linkId={LEO.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    const endedText = screen.getByRole("main").textContent;
    expect(endedText).not.toMatch(/Leo|A Level/);
    expect(screen.queryByRole("navigation", { name: /sections/ })).not.toBeInTheDocument();
    // The title is set by an effect after the page renders: wait for it rather than race it.
    await waitFor(() => expect(document.title).toBe("Not available · Parent / Guardian · PapaCambridge"));
    ended.unmount();

    const unknown = renderPortal(childHref("lk-0000unknown"), <ChildOverview linkId="lk-0000unknown" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    expect(screen.getByRole("main").textContent).toBe(endedText);
    unknown.unmount();

    // A link id is never a name or email: knowing a name opens nothing.
    renderPortal(childHref("Leo", "progress"), <ChildProgress linkId="Leo" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
  });

  it("removes an ended child from the switcher and says access ended on the overview", async () => {
    preview("ended");
    renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByText("Access to Leo’s information ended")).toBeInTheDocument();
    expect(screen.getByText(/This happens when either of you ends the link/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Child: Aisha, CAIE IGCSE. Switch child" }));
    await screen.findByRole("menuitem", { name: /Aisha/ });
    expect(screen.queryByRole("menuitem", { name: /Leo/ })).not.toBeInTheDocument();
  });

  it("builds every account destination: none is a planned placeholder (1D.6)", () => {
    expect(ACCOUNT_DESTINATIONS.map((destination) => `${destination.id} ${destination.href}`)).toEqual([
      "children /parent/children",
      "notifications /parent/notifications",
      "settings /parent/settings",
    ]);
    expect(ACCOUNT_DESTINATIONS.every((destination) => !("planned" in destination))).toBe(true);
  });

  it("keeps a page's tab title when the route's own title is streamed in after it", async () => {
    const title = "Overview · Aisha · Parent / Guardian · PapaCambridge";
    function Page() {
      usePortalTitle(title);
      return null;
    }
    const { unmount } = render(<Page />);
    expect(document.title).toBe(title);
    document.title = "Overview · Parent / Guardian · PapaCambridge"; // what Next's streamed metadata does
    await waitFor(() => expect(document.title).toBe(title));
    unmount();
  });
});
