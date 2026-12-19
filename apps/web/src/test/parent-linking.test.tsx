import { ChildAccess } from "@/components/parent/child-access";
import { ChildOverview } from "@/components/parent/child-overview";
import { ChildrenPage } from "@/components/parent/children-page";
import { LinkChild } from "@/components/parent/link-child";
import { applyLinkAction, EMPTY_LINKS, normalizeCode, PROTOTYPE_LIMITS, requestOpenUntil, type LinkAction, type LinkState } from "@/components/parent/links";
import { childPageHref, LINK_CHILD_HREF, parentLocation, switchChildHref } from "@/components/parent/nav-config";
import { guardianView, PARENT_PREVIEW_KEY, type GuardianScenario } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { PortalHome } from "@/components/parent/portal-home";
import { ALL_CATEGORIES, hiddenFor, scopeRecord, sharedFor } from "@/components/parent/sharing";
import { AppProviders } from "@/components/providers";
import type { ChildRecord } from "@/data/parent/model";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { formatDay } from "@/lib/calendar-date";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Children and account linking (Phase 1D.3A): the sample linking service (requests, codes, answers,
 * ending, sharing), the Children page, Link a child, what you can see, and how a student's narrowed
 * sharing reaches the overview. Synthetic family only; nothing is sent or saved.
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

const [AISHA, LEO, MAYA, JONAH] = SAMPLE_FAMILY.children as unknown as [
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
];
const [VALID_MAYA, VALID_AISHA, EXPIRED, USED] = SAMPLE_FAMILY.codes as unknown as [
  (typeof SAMPLE_FAMILY.codes)[0],
  (typeof SAMPLE_FAMILY.codes)[0],
  (typeof SAMPLE_FAMILY.codes)[0],
  (typeof SAMPLE_FAMILY.codes)[0],
];

function preview(scenario: GuardianScenario) {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections: "ready" }));
}

function renderPortal(pathname: string, page: ReactNode) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

/** Runs actions against the sample service, from a scenario's state. */
function run(scenario: GuardianScenario, ...actions: LinkAction[]) {
  let state: LinkState = guardianView(SAMPLE_FAMILY, scenario);
  const outcomes = actions.map((action) => {
    const result = applyLinkAction(state, action, SAMPLE_FAMILY);
    state = result.state;
    return result.outcome;
  });
  return { state, outcomes };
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

describe("the sample linking service", () => {
  it("answers a request the same way whatever the address, and never shows anything for it", () => {
    const { state, outcomes } = run("two-children", { type: "request", address: "  Someone@Example.com ", label: "Parent" }, { type: "request", address: "nobody-uses-this@example.org", label: "Guardian" });
    expect(outcomes.map((outcome) => outcome.kind)).toEqual(["sent", "sent"]);
    expect(state.pending.map((request) => request.address)).toEqual(["someone@example.com", "nobody-uses-this@example.org"]);
    // A request links nobody: the linked children are unchanged until a student accepts.
    expect(state.linked.map((child) => child.name)).toEqual(["Aisha", "Leo"]);
    expect(state.pending[0]!.id).toMatch(/^rq-[0-9a-f]{6}$/);
    expect(state.pending[0]!.id).not.toContain("someone");
  });

  it("does not send the same request twice, and sends a not-accepted one again", () => {
    const repeat = run("pending", { type: "request", address: "J.Sample@example.com", label: "Parent" });
    expect(repeat.outcomes[0]).toMatchObject({ kind: "already-waiting", request: { address: "j.sample@example.com" } });
    expect(repeat.state.pending).toHaveLength(1);
    const again = run("all-states", { type: "send-again", id: SAMPLE_FAMILY.notAccepted.id });
    expect(again.state.notAccepted).toEqual([]);
    expect(again.state.pending.map((request) => [request.address, request.sent])).toEqual([
      ["j.sample@example.com", "2026-12-12"],
      ["r.sample@example.com", SAMPLE_FAMILY.asOf],
    ]);
    expect(run("two-children", { type: "request", address: "not an address", label: "Parent" }).outcomes[0]!.kind).toBe("none");
  });

  it("links with a valid code once, says so if already linked, and answers wrong, expired and used codes alike", () => {
    const linked = run("two-children", { type: "code", code: "k7qm-4trx", label: "Guardian" });
    expect(linked.outcomes[0]).toMatchObject({ kind: "linked", link: { id: MAYA.id, name: "Maya", label: "Guardian", linkedSince: SAMPLE_FAMILY.asOf } });
    expect(linked.state.linked.map((child) => child.name)).toEqual(["Aisha", "Leo", "Maya"]);
    expect(linked.state.history[MAYA.id]!.at(-1)).toEqual({ day: SAMPLE_FAMILY.asOf, kind: "code" });

    expect(run("two-children", { type: "code", code: VALID_AISHA.code, label: "Parent" }).outcomes[0]).toMatchObject({ kind: "already-linked", link: { name: "Aisha" } });

    const failed = run("two-children", { type: "code", code: "ZZZZ-ZZZZ", label: "Parent" }, { type: "code", code: EXPIRED.code, label: "Parent" }, { type: "code", code: USED.code, label: "Parent" });
    expect(failed.outcomes).toEqual([{ kind: "code-failed" }, { kind: "code-failed" }, { kind: "code-failed" }]);
    expect(failed.state.linked).toHaveLength(2);

    // A used code fails like any other once it has linked, even after the link ends.
    const reused = run("two-children", { type: "code", code: VALID_MAYA.code, label: "Parent" }, { type: "end", linkId: MAYA.id }, { type: "code", code: VALID_MAYA.code, label: "Parent" });
    expect(reused.outcomes.map((outcome) => outcome.kind)).toEqual(["linked", "done", "code-failed"]);
    expect(normalizeCode(" k7qm-4trx ")).toBe("K7QM4TRX");
  });

  it("asks for a wait after the prototype's limit of wrong codes", () => {
    const tries = Array.from({ length: PROTOTYPE_LIMITS.codeTries }, () => ({ type: "code", code: "ZZZZZZZZ", label: "Parent" }) as const);
    const { state, outcomes } = run("two-children", ...tries, { type: "code", code: VALID_MAYA.code, label: "Parent" });
    expect(outcomes.slice(0, -2).every((outcome) => outcome.kind === "code-failed")).toBe(true);
    expect(outcomes.at(-2)).toEqual({ kind: "wait" });
    // Even a valid code waits: the limit protects the code space, not one code.
    expect(outcomes.at(-1)).toEqual({ kind: "wait" });
    expect(state.linked).toHaveLength(2);
  });

  it("makes a link only when the student accepts, and treats declined and expired alike", () => {
    const accepted = run("pending", { type: "student-accept", id: SAMPLE_FAMILY.pending.id });
    expect(accepted.state.linked.map((child) => child.name)).toEqual(["Jonah"]);
    expect(accepted.state.pending).toEqual([]);
    expect(accepted.state.history[JONAH.id]).toEqual([
      { day: SAMPLE_FAMILY.pending.sent, kind: "requested" },
      { day: SAMPLE_FAMILY.asOf, kind: "accepted" },
    ]);
    // Accepting again changes nothing: no second link for the same child.
    expect(applyLinkAction(accepted.state, { type: "student-accept", id: SAMPLE_FAMILY.pending.id }, SAMPLE_FAMILY).outcome.kind).toBe("none");
    const declined = run("pending", { type: "student-decline", id: SAMPLE_FAMILY.pending.id }).state;
    const expired = run("pending", { type: "expire", id: SAMPLE_FAMILY.pending.id }).state;
    expect(declined).toEqual(expired);
    expect(declined.notAccepted.map((request) => request.address)).toEqual(["j.sample@example.com"]);
    expect(declined.linked).toEqual([]);
  });

  it("ends a link from either side the same way, and keeps a history row with no information", () => {
    const byGuardian = run("two-children", { type: "end", linkId: LEO.id }).state;
    const byStudent = run("two-children", { type: "student-end", linkId: LEO.id }).state;
    expect(byGuardian).toEqual(byStudent);
    expect(byGuardian.linked.map((child) => child.name)).toEqual(["Aisha"]);
    expect(byGuardian.ended).toEqual([{ id: LEO.id, name: "Leo", ended: SAMPLE_FAMILY.asOf }]);
    expect(byGuardian.history[LEO.id]!.at(-1)).toEqual({ day: SAMPLE_FAMILY.asOf, kind: "ended" });
  });

  it("lets a student narrow what one guardian sees, never widen it, separately for each child", () => {
    const { state, outcomes } = run("two-children", { type: "student-share", linkId: AISHA.id, shared: ["results", "days", "everything" as never] });
    expect(outcomes[0]!.kind).toBe("done");
    expect(sharedFor(state.sharing, AISHA.id)).toEqual(["results", "days"]);
    expect(sharedFor(state.sharing, LEO.id)).toEqual(ALL_CATEGORIES);
    expect(state.history[AISHA.id]!.at(-1)).toEqual({ day: SAMPLE_FAMILY.asOf, kind: "sharing" });
    // A student who isn't linked can't share anything.
    expect(run("two-children", { type: "student-share", linkId: MAYA.id, shared: ["results"] }).outcomes[0]!.kind).toBe("none");
  });

  it("takes a category the student turned off out of what the page receives", () => {
    const record = SAMPLE_FAMILY.records[AISHA.id] as ChildRecord;
    const scoped = scopeRecord(record, hiddenFor(["practice", "days"]))!;
    expect(scoped.results).toEqual([]);
    expect(scoped.activity).toEqual([]);
    expect(scoped.subjects.every((subject) => subject.course === null)).toBe(true);
    expect(scoped.week.studied).toEqual(record.week.studied);
    expect(scoped.subjects[0]!.topics).toEqual(record.subjects[0]!.topics);
    const none = scopeRecord(record, hiddenFor([]))!;
    expect(JSON.stringify(none)).not.toMatch(/Paper 2 mock|Finished a mock/);
    expect(none.marked).toEqual({ answerKey: 0, selfMarked: 0 });
    expect(none.week.studied).toEqual([]);
    expect(scopeRecord(record, hiddenFor(ALL_CATEGORIES))).toBe(record);
  });

  it("never holds other guardians, the student's email or anything private", () => {
    const keys = new Set<string>();
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) {
          keys.add(key);
          walk(inner);
        }
    };
    walk(guardianView(SAMPLE_FAMILY, "all-states"));
    expect(["guardians", "otherGuardians", "email", "answers", "notes", "conversation", "orders"].filter((key) => keys.has(key))).toEqual([]);
    expect(EMPTY_LINKS.linked).toEqual([]);
  });
});

describe("paths", () => {
  it("knows Link a child and a child's own pages, and switching child keeps the page", () => {
    expect(parentLocation(LINK_CHILD_HREF)).toEqual({ kind: "link" });
    expect(parentLocation(childPageHref(AISHA.id, "access"))).toEqual({ kind: "child-page", linkId: AISHA.id, page: "access" });
    expect(parentLocation(childPageHref(AISHA.id, "plan"))).toEqual({ kind: "child-page", linkId: AISHA.id, page: "plan" });
    expect(switchChildHref(childPageHref(AISHA.id, "access"), LEO.id)).toBe(`/parent/children/${LEO.id}/access`);
  });
});

describe("the Children page", () => {
  it("lists every link by state, with only the address the guardian typed for requests", async () => {
    preview("all-states");
    renderPortal("/parent/children", <ChildrenPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Children" })).toBeInTheDocument();
    const linked = await screen.findByRole("list", { name: "Linked children" });
    const rows = within(linked).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByRole("heading", { level: 3 }).textContent)).toEqual(["Aisha", "Maya"]);
    expect(within(rows[0]!).getByText("Linked")).toBeInTheDocument();
    expect(within(rows[0]!).getByText(`You’re their parent · Since ${formatDay(AISHA.linkedSince)} · Shares everything a guardian can see`)).toBeInTheDocument();
    expect(within(rows[0]!).getByRole("link", { name: "Aisha" })).toHaveAttribute("href", `/parent/children/${AISHA.id}`);
    expect(within(rows[0]!).getByRole("link", { name: "Student Plan for Aisha" })).toHaveAttribute("href", `/parent/children/${AISHA.id}/plan`);
    expect(within(rows[0]!).getByRole("link", { name: "Manage access to Aisha" })).toHaveAttribute("href", `/parent/children/${AISHA.id}/access`);

    const waiting = screen.getByRole("list", { name: "Requests waiting for a response" });
    expect(within(waiting).getByRole("heading", { name: "j.sample@example.com" })).toBeInTheDocument();
    expect(within(waiting).getByText(`As their parent · Sent ${formatDay("2026-12-12")} · Open until ${formatDay(requestOpenUntil(SAMPLE_FAMILY.pending.sent))}`)).toBeInTheDocument();
    // A waiting request names nobody: the student who would answer it is unknown to the guardian.
    expect(within(waiting).queryByText(/Jonah/)).not.toBeInTheDocument();
    const closed = screen.getByRole("list", { name: "Requests not accepted" });
    expect(within(closed).getByText("Not accepted")).toBeInTheDocument();
    expect(within(closed).queryByText(/declined|expired/i)).not.toBeInTheDocument();
    const ended = screen.getByRole("list", { name: "Ended links" });
    expect(within(ended).getByText("Access ended")).toBeInTheDocument();
    expect(within(ended).queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText(/Prototype defaults, not decided yet: a request stays open for 14 days/)).toBeInTheDocument();
  });

  it("cancels a request after a confirmation, and sends a not-accepted one again", async () => {
    preview("all-states");
    renderPortal("/parent/children", <ChildrenPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel request to j.sample@example.com" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Cancel this request?" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Keep it" })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel request" }));
    await waitFor(() => expect(screen.queryByRole("list", { name: "Requests waiting for a response" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Send again to r.sample@example.com" }));
    const waiting = await screen.findByRole("list", { name: "Requests waiting for a response" });
    expect(within(waiting).getByRole("heading", { name: "r.sample@example.com" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Requests not accepted" })).not.toBeInTheDocument();
  });

  it("says when no child is linked yet", async () => {
    preview("no-children");
    renderPortal("/parent/children", <ChildrenPage />);
    expect(await screen.findByText(/No children linked yet. Send your child a request/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Link a child" })).toHaveAttribute("href", LINK_CHILD_HREF);
  });

  it("simulates the student's answer in development with fixtures, and the accepted child joins the switcher", async () => {
    preview("pending");
    renderPortal("/parent/children", <ChildrenPage />);
    const sim = await screen.findByRole("complementary", { name: "Simulate the student’s side" });
    expect(within(sim).getByText("Reviewer only · not part of the portal")).toBeInTheDocument();
    expect(within(sim).getByText("K7QM-4TRX")).toBeInTheDocument();
    fireEvent.click(within(sim).getByRole("button", { name: "Accept as Jonah" }));
    const linked = await screen.findByRole("list", { name: "Linked children" });
    expect(within(linked).getByRole("link", { name: "Jonah" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Jonah, choose a child" }));
    expect(await screen.findByRole("menuitem", { name: /Jonah/ })).toBeInTheDocument();
  });

  it("leaves the simulation out without fixtures", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    renderPortal("/parent/children", <ChildrenPage />);
    // Without fixtures there is no guardian: the shell shows the signed-out entry instead of the page.
    expect(await screen.findByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Simulate the student’s side" })).not.toBeInTheDocument();
  });
});

describe("Link a child", () => {
  async function openLink(scenario: GuardianScenario = "two-children") {
    preview(scenario);
    renderPortal(LINK_CHILD_HREF, <LinkChild />);
    expect(await screen.findByRole("heading", { level: 1, name: "Link a child" })).toBeInTheDocument();
  }

  it("sends a request and answers without saying whether a student uses the address", async () => {
    await openLink();
    fireEvent.click(screen.getByRole("button", { name: /Send a request to their email/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Send a request" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Enter your child’s email address.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Your child’s email address/), { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Enter an email address like name@example.com.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Your child’s email address/), { target: { value: "new.student@example.com" } });
    fireEvent.click(screen.getByLabelText("Guardian"));
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    const title = await screen.findByRole("heading", { level: 1, name: "Request sent" });
    await waitFor(() => expect(title).toHaveFocus());
    expect(screen.getByText("If a PapaCambridge student uses new.student@example.com, they’ll see your request in their account. Nothing is shared with you until they accept.")).toBeInTheDocument();
    expect(screen.getByText(/No email is sent in this prototype/)).toBeInTheDocument();
  });

  it("says a request to the same address is already waiting", async () => {
    await openLink("pending");
    fireEvent.click(screen.getByRole("button", { name: /Send a request to their email/ }));
    fireEvent.change(await screen.findByLabelText(/Your child’s email address/), { target: { value: "J.Sample@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("You’ve already sent a request to j.sample@example.com.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "Request sent" })).not.toBeInTheDocument();
  });

  it("links with a code, and gives the same answer for a wrong or expired code", async () => {
    await openLink();
    fireEvent.click(screen.getByRole("button", { name: /Enter a code from your child/ }));
    const field = await screen.findByLabelText(/Link code/);
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(await screen.findByText("Enter the code your child gave you.")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: "ZZZZ-ZZZZ" } });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    const wrong = (await screen.findByRole("alert")).textContent;
    fireEvent.change(field, { target: { value: "t3wn-8rfa" } });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(wrong));
    expect(wrong).toMatch(/^That code didn’t work\. A code works once, for a limited time\./);
    fireEvent.change(field, { target: { value: "K7QM-4TRX" } });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(await screen.findByRole("heading", { level: 1, name: "You’re linked to Maya" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Maya’s overview" })).toHaveAttribute("href", `/parent/children/${MAYA.id}`);
  });

  it("says when the child is already linked", async () => {
    await openLink();
    fireEvent.click(screen.getByRole("button", { name: /Enter a code from your child/ }));
    fireEvent.change(await screen.findByLabelText(/Link code/), { target: { value: VALID_AISHA.code } });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(await screen.findByText("You’re already linked to Aisha.")).toBeInTheDocument();
  });
});

describe("what you can see, and a student's narrowed sharing", () => {
  it("shows which categories each child shares, independently, and what always stays private", async () => {
    preview("shares-less");
    const { unmount } = renderPortal(childPageHref(AISHA.id, "access"), <ChildAccess linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "What you can see" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "What Aisha shares with you" });
    const state = (label: string) => within(within(list).getByText(label).closest("li")!).getByText(/^(Shared|Not shared|Always, while you’re linked)$/).textContent;
    expect(state("Practice")).toBe("Shared");
    expect(state("Mock and test results")).toBe("Not shared");
    expect(state("What they finished")).toBe("Not shared");
    expect(state("Who they are")).toBe("Always, while you’re linked");
    expect(screen.getByRole("heading", { name: "Always private" })).toBeInTheDocument();
    expect(screen.getByText("Any other parent or guardian linked to them")).toBeInTheDocument();
    const history = screen.getByRole("list", { name: "Link history" });
    expect(within(history).getAllByRole("listitem").map((item) => item.textContent)).toEqual([`${formatDay("2026-09-14")}Aisha accepted`, `${formatDay("2026-09-12")}You sent a request`]);
    unmount();
    renderPortal(childPageHref(LEO.id, "access"), <ChildAccess linkId={LEO.id} />);
    const leo = await screen.findByRole("list", { name: "What Leo shares with you" });
    expect(within(leo).queryByText("Not shared")).not.toBeInTheDocument();
    expect(screen.getByText("You entered a link code Leo made")).toBeInTheDocument();
  });

  it("says Not shared in the overview instead of showing the data or an empty zero", async () => {
    preview("shares-less");
    renderPortal(`/parent/children/${AISHA.id}`, <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Aisha" })).toBeInTheDocument();
    expect(screen.getByText("Results: not shared.")).toBeInTheDocument();
    expect(screen.getByText("What they finished: not shared.")).toBeInTheDocument();
    expect(screen.queryByText(/No mocks or tests taken yet|Nothing finished yet/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Paper 2 mock/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Course progress not shared/).length).toBe(3);
    expect(screen.getByText("Days with study").closest("div")).not.toHaveTextContent("Not shared");
    expect(screen.getByRole("link", { name: "What you can see" })).toHaveAttribute("href", childPageHref(AISHA.id, "access"));
  });

  it("shows the narrowed categories as not shared on the children at a glance", async () => {
    preview("shares-less");
    renderPortal("/parent", <PortalHome />);
    const rows = await screen.findAllByRole("listitem");
    const aisha = rows.find((row) => within(row).queryByRole("link", { name: "Aisha" }))!;
    const leo = rows.find((row) => within(row).queryByRole("link", { name: "Leo" }))!;
    expect(within(aisha).getByText("Results not shared")).toBeInTheDocument();
    expect(within(leo).queryByText(/not shared/)).not.toBeInTheDocument();
  });

  it("ends access after a confirmation; the child's information is then not available", async () => {
    preview("two-children");
    const { unmount } = renderPortal(childPageHref(LEO.id, "access"), <ChildAccess linkId={LEO.id} />);
    fireEvent.click(await screen.findByRole("button", { name: "End access to Leo" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End access to Leo?" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole("button", { name: "End access" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/parent/children"));
    unmount();
    // The simulated change lasts in this tab while the shell stays mounted; a fresh render starts from the scenario.
  });

  it("hides the child at once when the student removes the guardian", async () => {
    preview("two-children");
    renderPortal(childPageHref(LEO.id, "access"), <ChildAccess linkId={LEO.id} />);
    const sim = await screen.findByRole("complementary", { name: "Simulate the student’s side" });
    fireEvent.click(within(sim).getByRole("checkbox", { name: "Mock and test results" }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: "What Leo shares with you" })).getByText("Not shared")).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(within(sim).getByRole("button", { name: "End the link as Leo" }));
    });
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "What you can see" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /sections/ })).not.toBeInTheDocument();
    expect(document.querySelector("main")).not.toHaveTextContent("Leo");
  });
});
