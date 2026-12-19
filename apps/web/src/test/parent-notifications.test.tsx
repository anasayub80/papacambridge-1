import { ChildAccess } from "@/components/parent/child-access";
import { compareDates, formatDay } from "@/lib/calendar-date";
import { applyLinkAction, type LinkState } from "@/components/parent/links";
import { childPageHref, notificationsHref, parentLocation } from "@/components/parent/nav-config";
import {
  applyNotificationFilter,
  bellLabel,
  byDay,
  DEFAULT_PREFERENCES,
  guardianNotifications,
  NOTIFICATION_GROUPS,
  notificationFilterFrom,
  unreadCount,
  type GuardianNotification,
  type NotificationSources,
} from "@/components/parent/notifications";
import { NotificationsPage } from "@/components/parent/notifications-page";
import { guardianView, PARENT_PREVIEW_KEY, SCENARIOS, useParentUi, type GuardianScenario, type SectionMode } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { ALL_CATEGORIES } from "@/components/parent/sharing";
import { StudentSim } from "@/components/parent/student-sim";
import { AppProviders } from "@/components/providers";
import type { ShareCategory } from "@/data/parent/model";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseOption, openSelect } from "./select-helpers";

/*
 * The guardian's notifications (Phase 1D.6): one typed model written at read time from the link
 * state and the same sharing scope as every other page, so a category a child keeps to themselves or
 * an ended link leaves no trace in a title, text, count, label or address; one neutral "Access ended"
 * line that never says who ended it; no other guardian, time, activity or presence; the bell's count;
 * All and Unread, the child filter, Mark as read and Mark all as read; and the empty, loading and
 * error states. In-app only. Synthetic family only (PC_FIXTURES=1 in tests).
 */

const nav = vi.hoisted(() => ({ pathname: "/parent/notifications", search: "", push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const byName = (name: string) => SAMPLE_FAMILY.children.find((child) => child.name === name)!;
const AISHA = byName("Aisha");
const LEO = byName("Leo");
const MAYA = byName("Maya");
const ADDRESS = SAMPLE_FAMILY.guardian.address;
const AISHA_RESULTS = SAMPLE_FAMILY.records[AISHA.id]!.results;

function preview(scenario: GuardianScenario, sections: SectionMode = "ready") {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections }));
}

function renderPortal(page: ReactNode, pathname = "/parent/notifications", search = "") {
  nav.pathname = pathname;
  nav.search = search;
  window.history.replaceState(null, "", `${pathname}${search ? `?${search}` : ""}`);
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

function notesFor(links: LinkState, extra: Partial<NotificationSources> = {}): GuardianNotification[] {
  return guardianNotifications({ links, address: ADDRESS, account: ADDRESS, family: SAMPLE_FAMILY, ...extra });
}

/** Everything a notification can show or link to, as one string: titles, text, labels, child, address. */
const everything = (items: readonly GuardianNotification[]) => JSON.stringify(items.map((item) => [item.id, item.title, item.body, item.href, item.child, bellLabel(unreadCount(items))]));

/** The bell in the portal's top bar (testing-library also counts the page head's <header> as a banner). */
const bell = () => within(document.querySelector<HTMLElement>("header.gd-top")!).getByRole("link", { name: /^Notifications/ });
const list = () => screen.getByRole("region", { name: "Your notifications" });

/**
 * The notifications as the context holds them, beside a page. (Two pages can't share a test render:
 * each keeps the tab title as its own.)
 */
function NotificationProbe() {
  const { notifications } = useParentUi();
  if (notifications.status !== "ready") return null;
  return (
    <ul aria-label="Notification probe">
      {notifications.items.map((item) => (
        <li key={item.id}>
          {item.title} | {item.href}
        </li>
      ))}
    </ul>
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the notification model", () => {
  it("writes each notification at read time, newest first, with an opaque id and a page the guardian may open", () => {
    const items = notesFor(linksOf("two-children"));
    expect(items.map((item) => `${item.day} ${item.kind} ${item.read ? "read" : "unread"}`)).toEqual([
      // A day's rows child by child, rows about no child last (owner decision on PQA-010, 18 Dec 2026).
      "2026-12-12 new-result unread",
      "2026-12-12 invitation unread",
      "2026-12-10 new-result unread",
      "2026-12-09 new-result read",
      "2026-12-08 new-result read",
      "2026-12-02 plan-purchase read",
      "2026-09-14 request-accepted read",
    ]);
    expect(unreadCount(items)).toBe(3);
    for (const item of items) {
      expect(item.id).toMatch(/^nt-[0-9a-f]{6}$/);
      expect(item.href).toMatch(/^\/parent\//);
      expect(item.group).toBe(NOTIFICATION_GROUPS.find((group) => group.id === item.group)!.id);
    }
    // The ids give nothing away: no link id, name, address or invitation token.
    const ids = items.map((item) => item.id).join(" ");
    for (const secret of [AISHA.id, LEO.id, "Aisha", "Leo", ADDRESS, "iv-"]) expect(ids).not.toContain(secret);
    expect(byDay(items).map((day) => day.day)).toEqual(["2026-12-12", "2026-12-10", "2026-12-09", "2026-12-08", "2026-12-02", "2026-09-14"]);
  });

  it("names no student before an invitation is opened, and never another guardian, a time or presence", () => {
    for (const scenario of SCENARIOS) {
      if (scenario === "signed-out") continue;
      const items = notesFor(linksOf(scenario));
      const text = everything(items);
      // Another guardian's address on the sample invitations never appears.
      for (const invitation of SAMPLE_FAMILY.invitations.filter((item) => item.address !== ADDRESS)) expect(text).not.toContain(invitation.address);
      expect(text).not.toMatch(/\b\d{1,2}:\d{2}\b|minutes?|hours?|online|last seen|inactive|hasn.t studied|logged in/i);
      for (const invitation of items.filter((item) => item.kind === "invitation")) {
        expect(invitation.child).toBeNull();
        expect(`${invitation.title} ${invitation.body}`).not.toMatch(new RegExp(SAMPLE_FAMILY.children.map((child) => child.name).join("|")));
      }
    }
  });

  it("removes an ended child's notifications and says the same neutral line whoever ended it", () => {
    const two = linksOf("two-children");
    const byGuardian = applyLinkAction(two, { type: "end", linkId: LEO.id }, SAMPLE_FAMILY).state;
    const byStudent = applyLinkAction(two, { type: "student-end", linkId: LEO.id }, SAMPLE_FAMILY).state;
    const fromGuardian = notesFor(byGuardian);
    const fromStudent = notesFor(byStudent);
    expect(everything(fromGuardian)).toBe(everything(fromStudent));
    const ended = fromGuardian.filter((item) => item.kind === "access-ended");
    expect(ended).toHaveLength(1);
    expect(ended[0]).toMatchObject({ title: "Access to Leo’s information ended", href: "/parent/children", child: null, read: false });
    expect(ended[0]!.body).toBe("This happens when either of you ends the link. Their information no longer shows here.");
    // Nothing else about Leo is left: no result, address or child label.
    const rest = fromGuardian.filter((item) => item.kind !== "access-ended");
    expect(everything(rest)).not.toMatch(/Leo|lk-b41d06f8|rs-52b|rs-49d|9709|9702/);
    // Aisha's are kept.
    expect(rest.filter((item) => item.child?.id === AISHA.id).length).toBe(notesFor(two).filter((item) => item.child?.id === AISHA.id).length);
    expect(everything(fromGuardian)).not.toMatch(/you ended|Leo ended|removed you|by Leo|by you/i);
  });

  it("leaves no trace of a category a child keeps to themselves, one category at a time", () => {
    const two = linksOf("two-children");
    const all = notesFor(two);
    for (const hidden of ALL_CATEGORIES) {
      const shared = ALL_CATEGORIES.filter((category) => category !== hidden) as ShareCategory[];
      const items = notesFor({ ...two, sharing: { [AISHA.id]: shared } });
      const text = everything(items);
      if (hidden === "results") {
        expect(items.filter((item) => item.kind === "new-result" && item.child?.id === AISHA.id)).toEqual([]);
        for (const result of AISHA_RESULTS) {
          expect(text).not.toContain(result.id);
          expect(text).not.toContain(result.title);
        }
        expect(text).not.toContain(`/parent/children/${AISHA.id}/results`);
        // The count is taken after the scoping: Aisha's one unread result no longer counts.
        expect(unreadCount(items)).toBe(unreadCount(all) - 1);
      } else if (hidden === "days") {
        // Without study days a result is told once its week is over, dated that Monday, and says only its week
        // (owner decision, 18 Dec 2026): this week's results wait, and no result shows the day it was sat.
        const aisha = items.filter((item) => item.kind === "new-result" && item.child?.id === AISHA.id);
        for (const item of aisha) {
          expect(new Date(`${item.day}T00:00:00Z`).getUTCDay()).toBe(1);
          expect(item.body).toMatch(/, in the week of \d{1,2} \w+ \d{4}$/);
        }
        // A Monday's own date is also its week's: every other day must not appear.
        for (const result of AISHA_RESULTS.filter((item) => new Date(`${item.day}T00:00:00Z`).getUTCDay() !== 1)) expect(text).not.toContain(formatDay(result.day));
        expect(aisha.every((item) => compareDates(item.day, SAMPLE_FAMILY.asOf) <= 0)).toBe(true);
        // Nothing else changes.
        expect(items.filter((item) => !(item.kind === "new-result" && item.child?.id === AISHA.id)).map((item) => item.id)).toEqual(
          all.filter((item) => !(item.kind === "new-result" && item.child?.id === AISHA.id)).map((item) => item.id),
        );
      } else {
        // Results don't depend on the other categories, and nothing else about them is ever written.
        expect(items.map((item) => item.id)).toEqual(all.map((item) => item.id));
      }
    }
    const nothing = notesFor({ ...two, sharing: { [AISHA.id]: [] } });
    expect(nothing.filter((item) => item.child?.id === AISHA.id).map((item) => item.kind)).toEqual(["plan-purchase", "request-accepted"]);
  });

  it("only narrows by preference: turning a kind on never shows more than the child shares", () => {
    const nothing = { ...linksOf("two-children"), sharing: { [AISHA.id]: [] as ShareCategory[] } };
    const on = notesFor(nothing, { preferences: DEFAULT_PREFERENCES });
    expect(on.some((item) => item.kind === "new-result" && item.child?.id === AISHA.id)).toBe(false);
    const resultsOff = notesFor(linksOf("two-children"), { preferences: { ...DEFAULT_PREFERENCES, results: false } });
    expect(resultsOff.map((item) => item.kind)).not.toContain("new-result");
    expect(unreadCount(resultsOff)).toBe(1);
    expect(notesFor(linksOf("two-children"), { preferences: { links: false, plans: false, results: false } })).toEqual([]);
  });

  it("tells a guardian about a sharing change without saying what changed", () => {
    const two = linksOf("two-children");
    const changed = applyLinkAction(two, { type: "student-share", linkId: LEO.id, shared: ["practice"] }, SAMPLE_FAMILY).state;
    const items = notesFor(changed);
    const note = items.find((item) => item.kind === "sharing-changed")!;
    expect(note).toMatchObject({ title: "Leo changed what they share with you", href: childPageHref(LEO.id, "access"), read: false });
    expect(`${note.title} ${note.body}`).not.toMatch(/Practice|result|course|days|finished/i);
    // And Leo's results go with the change.
    expect(items.some((item) => item.kind === "new-result" && item.child?.id === LEO.id)).toBe(false);
  });

  it("covers the pending, not accepted, no-children and no-notifications states", () => {
    expect(notesFor(linksOf("no-study"))).toEqual([]);
    expect(notesFor(linksOf("no-children")).map((item) => item.kind)).toEqual(["invitation"]);
    expect(notesFor(linksOf("pending")).map((item) => item.kind)).toEqual(["invitation"]);
    const states = notesFor(linksOf("all-states"));
    const declined = states.find((item) => item.kind === "request-not-accepted")!;
    expect(declined).toMatchObject({ title: `Your request to ${SAMPLE_FAMILY.notAccepted.address} wasn’t accepted`, href: "/parent/children", child: null });
    // Maya is linked there, so her invitation is no longer news.
    expect(states.map((item) => item.kind)).not.toContain("invitation");
    expect(everything(states)).not.toContain(MAYA.name);
  });

  it("counts read ones from the sample's last read and this tab's Mark as read", () => {
    const two = linksOf("two-children");
    const unread = notesFor(two).filter((item) => !item.read);
    const after = notesFor(two, { readIds: new Set(unread.map((item) => item.id)) });
    expect(unreadCount(after)).toBe(0);
    expect(bellLabel(null)).toBe("Notifications");
    expect(bellLabel(0)).toBe("Notifications, none unread");
    expect(bellLabel(3)).toBe("Notifications, 3 unread");
  });

  it("reads the filter from the address, and an ended or unknown child as all children", () => {
    const linked = [{ id: AISHA.id }];
    expect(notificationFilterFrom(new URLSearchParams("show=unread"), linked)).toEqual({ show: "unread", child: "all" });
    expect(notificationFilterFrom(new URLSearchParams(`child=${AISHA.id}`), linked)).toEqual({ show: "all", child: AISHA.id });
    expect(notificationFilterFrom(new URLSearchParams(`child=${LEO.id}&show=nope`), linked)).toEqual({ show: "all", child: "all" });
    const items = notesFor(linksOf("two-children"));
    expect(applyNotificationFilter(items, { show: "unread", child: LEO.id }).map((item) => item.id)).toEqual(["nt-b52d17"]);
    expect(notificationsHref("show=unread")).toBe("/parent/notifications?show=unread");
    expect(parentLocation("/parent/notifications")).toEqual({ kind: "account", id: "notifications" });
  });
});

describe("the bell and the notification centre", () => {
  it("names the scoped unread count on the bell and lists rows by day", async () => {
    preview("two-children");
    renderPortal(<NotificationsPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Notifications" })).toBeInTheDocument();
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 3 unread"));
    expect(bell()).toHaveAttribute("aria-current", "page");
    expect(within(bell()).getByText("3")).toHaveAttribute("aria-hidden", "true");
    const region = list();
    expect(within(region).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Saturday 12 December 2026",
      "Thursday 10 December 2026",
      "Wednesday 9 December 2026",
      "Tuesday 8 December 2026",
      "Wednesday 2 December 2026",
      "Monday 14 September 2026",
    ]);
    const result = within(region).getByRole("link", { name: "Unread: Leo has a new mock exam result in Mathematics" });
    expect(result).toHaveAttribute("href", "/parent/children/lk-b41d06f8/results/rs-52b");
    expect(within(region).getByRole("link", { name: "Your Student Plan purchase for Aisha" })).toHaveAttribute("href", `/parent/children/${AISHA.id}/plan`);
    expect(within(region).getByRole("link", { name: "Unread: You’ve been invited to link a child" })).toHaveAttribute("href", "/parent/invitation/iv-8d31b6c05e");
    expect(within(region).getAllByRole("button", { name: /^Mark as read: / })).toHaveLength(3);
    // In the portal only.
    expect(screen.getByText(/Only here in the portal: nothing is sent to your email or phone/)).toBeInTheDocument();
    expect(screen.getByText(/Prototype examples, not decided yet/)).toBeInTheDocument();
  });

  it("marks one as read, keeps focus on its row, and marks all as read", async () => {
    preview("two-children");
    renderPortal(<NotificationsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark as read: Leo has a new mock exam result in Mathematics" }));
    const region = list();
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 2 unread"));
    await waitFor(() => expect(within(region).getByRole("link", { name: "Leo has a new mock exam result in Mathematics" })).toHaveFocus());
    expect(within(region).getByRole("radio", { name: "Unread, 2" })).toBeInTheDocument();
    fireEvent.click(within(region).getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, none unread"));
    await waitFor(() => expect(screen.getByRole("heading", { level: 2, name: "Your notifications" })).toHaveFocus());
    expect(within(region).queryByRole("button", { name: /Mark/ })).not.toBeInTheDocument();
    expect(within(region).queryByText("Unread:")).not.toBeInTheDocument();
  });

  it("marks a notification read when it's opened", async () => {
    preview("two-children");
    renderPortal(<NotificationsPage />);
    fireEvent.click(await screen.findByRole("link", { name: "Unread: Aisha has a new mock exam result in Physics" }));
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 2 unread"));
  });

  it("shows unread only, by child, from the address, and says when nothing is unread", async () => {
    preview("two-children");
    renderPortal(<NotificationsPage />, "/parent/notifications", `show=unread&child=${LEO.id}`);
    await screen.findByRole("radiogroup", { name: "Show notifications" });
    const region = list();
    expect(within(region).getByRole("radio", { name: "Unread, 1" })).toHaveAttribute("aria-checked", "true");
    expect(within(region).getAllByRole("link").map((link) => link.textContent)).toEqual(["Unread: Leo has a new mock exam result in Mathematics"]);
    fireEvent.click(within(region).getByRole("button", { name: "Mark as read: Leo has a new mock exam result in Mathematics" }));
    expect(await within(region).findByText("No unread notifications about Leo. You’re up to date.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { level: 2, name: "Your notifications" })).toHaveFocus());
    fireEvent.click(within(region).getByRole("button", { name: "Show all" }));
    expect(await within(region).findByRole("link", { name: "Leo has a new mock exam result in Mathematics" })).toBeInTheDocument();
    expect(window.location.search).toBe(`?child=${LEO.id}`);
    // The child filter lists only linked children who have notifications.
    const pill = within(region).getByRole("combobox", { name: /Child/ });
    const options = within(openSelect(pill)).getAllByRole("option").map((option) => option.textContent);
    expect(options).toHaveLength(3);
    expect(options.join(" | ")).toMatch(/^All children.* \| Aisha.* \| Leo/);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    chooseOption(pill, /^All children/);
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("has no notifications for a guardian with nothing to hear about", async () => {
    preview("no-study");
    renderPortal(<NotificationsPage />);
    expect(await screen.findByText(/^No notifications yet\./)).toBeInTheDocument();
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, none unread"));
    expect(screen.queryByRole("radiogroup", { name: "Show notifications" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark all as read" })).not.toBeInTheDocument();
  });

  it("loads and fails on its own, with Try again", async () => {
    preview("two-children", "loading");
    const { unmount } = renderPortal(<NotificationsPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Notifications" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: /Loading your notifications/i })).toBeInTheDocument();
    expect(bell()).toHaveAccessibleName(/^Notifications/);
    unmount();
    window.sessionStorage.clear();
    preview("two-children", "error");
    renderPortal(<NotificationsPage />);
    const failed = await screen.findByRole("alert");
    expect(failed).toHaveTextContent("Your notifications didn’t load. The rest of the page still works.");
    // The header and the bell still work.
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 3 unread"));
    fireEvent.click(within(failed).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Unread: Leo has a new mock exam result in Mathematics" })).toBeInTheDocument();
  });

  it("removes a child at once when the student ends the link, and ignores the old address", async () => {
    preview("two-children");
    renderPortal(
      <>
        <NotificationsPage />
        <StudentSim linkId={LEO.id} />
      </>,
      "/parent/notifications",
      `child=${LEO.id}`,
    );
    await screen.findByRole("radiogroup", { name: "Show notifications" });
    const region = list();
    expect(within(region).getAllByRole("link").map((link) => link.textContent)).toEqual(["Unread: Leo has a new mock exam result in Mathematics", "Leo has a new mock exam result in Physics"]);
    const sim = screen.getByRole("complementary", { name: "Simulate the student’s side" });
    await act(async () => {
      fireEvent.click(within(sim).getByRole("button", { name: "End the link as Leo" }));
    });
    await waitFor(() => expect(within(region).getByRole("link", { name: "Unread: Access to Leo’s information ended" })).toHaveAttribute("href", "/parent/children"));
    // The filter reads as all children: nothing about Leo is left, and Aisha's stay.
    expect(region).not.toHaveTextContent(/Leo has|9709|9702|Leo ·/);
    expect(within(region).getByRole("link", { name: "Unread: Aisha has a new mock exam result in Physics" })).toBeInTheDocument();
    expect(within(region).queryByRole("combobox", { name: /Child/ })).not.toBeInTheDocument();
    for (const link of within(region).getAllByRole("link")) expect(link.getAttribute("href")).not.toContain(LEO.id);
  });

  it("removes a child's notifications after the guardian ends access, and keeps the other child", async () => {
    preview("two-children");
    renderPortal(
      <>
        <ChildAccess linkId={LEO.id} />
        <NotificationProbe />
      </>,
      childPageHref(LEO.id, "access"),
    );
    fireEvent.click(await screen.findByRole("button", { name: "End access to Leo" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End access to Leo?" });
    expect(dialog).toHaveTextContent("updates about Leo leave your notifications");
    expect(dialog).toHaveTextContent("It doesn’t close Leo’s account, cancel a Student Plan or give a refund.");
    fireEvent.click(within(dialog).getByRole("button", { name: "End access" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/parent/children"));
    const probe = screen.getByRole("list", { name: "Notification probe" });
    await waitFor(() => expect(probe).toHaveTextContent("Access to Leo’s information ended | /parent/children"));
    expect(probe).not.toHaveTextContent(/Leo has|You ended|Leo ended|lk-b41d06f8/);
    expect(probe).toHaveTextContent("Your Student Plan purchase for Aisha");
    expect(probe).toHaveTextContent("Aisha has a new mock exam result in Physics");
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 3 unread"));
  });

  it("shows no bell while signed out", async () => {
    preview("signed-out");
    renderPortal(<NotificationsPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Notifications/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/has a new/)).not.toBeInTheDocument();
  });
});
