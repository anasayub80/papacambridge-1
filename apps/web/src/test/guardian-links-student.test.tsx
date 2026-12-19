import LearnerHomePage from "@/app/learn/(shell)/page";
import { AccountLayout } from "@/components/account/account-layout";
import { accountSectionLabel, activeAccountSection, ACCOUNT_NAV_GROUPS, ACCOUNT_SECTIONS, GUARDIANS_SECTION } from "@/components/account/account-nav";
import { GuardianPage } from "@/components/account/guardians/guardian-page";
import { GuardiansPage } from "@/components/account/guardians/guardians-page";
import { LinkCodePage } from "@/components/account/guardians/link-code";
import { RequestReview } from "@/components/account/guardians/request-review";
import { SettingsOverview } from "@/components/account/overview";
import { PrivacySettings } from "@/components/account/privacy";
import { CheckoutFlow, DEMO_PROCESSING_MS } from "@/components/checkout/checkout-flow";
import { DemoConfirmation } from "@/components/checkout/demo-confirmation";
import { LearnerShell } from "@/components/learner/learner-shell";
import { invitationStatus } from "@/components/parent/accounts";
import { AppProviders } from "@/components/providers";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { GUARDIAN_INVITES_KEY, guardianInviteStore, openInvitations, type CheckoutInvitation } from "@/lib/guardian-invitation";
import { linkIdFor } from "@/lib/guardian-links/lifecycle";
import { loadStudentSample } from "@/lib/guardian-links/sample";
import { GUARDIAN_LINKS_KEY, savePreview } from "@/lib/guardian-links/student-store";
import { LEARNER_PROFILES_KEY, SAMPLE_PROFILE } from "@/lib/learner-state";
import { ownerForEmail, SAMPLE_OWNER } from "@/lib/owner";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref } from "@/lib/plan-checkout";
import { routes } from "@/lib/routes";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The student's Parents and guardians (Phase 1B.12B): T1–T9 and T14–T21 on the synthetic sample and
 * on a new demo account, through the same screens a reviewer uses. Each test starts with an empty tab.
 */

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn/settings/guardians" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const NEW_STUDENT = { name: "Riley Fresh", email: "riley.fresh@example.com", verified: true };

function signIn(account: { name: string; email: string; verified: boolean } = SAMPLE_STUDENT) {
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(account));
  if (account.email !== SAMPLE_STUDENT.email) {
    window.sessionStorage.setItem(LEARNER_PROFILES_KEY, JSON.stringify([{ ...SAMPLE_PROFILE, email: account.email }]));
  }
}

function renderHome() {
  nav.pathname = "/learn";
  return render(
    <AppProviders>
      <main id="main-content">
        <LearnerShell>
          <LearnerHomePage />
        </LearnerShell>
      </main>
    </AppProviders>,
  );
}

function renderSettings(page: ReactNode, pathname = routes.learnGuardians()) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <main id="main-content">
        <LearnerShell>
          <AccountLayout>{page}</AccountLayout>
        </LearnerShell>
      </main>
    </AppProviders>,
  );
}

/** Picks a sample scenario in "Simulate the guardian's side" (reviewer only). */
async function scenario(label: string) {
  const sim = await screen.findByRole("complementary", { name: "Simulate the guardian’s side" });
  fireEvent.click(within(sim).getByRole("button", { name: label }));
  return sim;
}

const sim = () => screen.getByRole("complementary", { name: "Simulate the guardian’s side" });
const storedLinks = () => JSON.parse(window.sessionStorage.getItem(GUARDIAN_LINKS_KEY) ?? "{}") as { books?: Record<string, { relationships: { id: string; kind: string; status: string; sharing: string[] }[] }> };

beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("where a student finds it (SG1–SG3, SG17)", () => {
  it("adds Parents and guardians to the settings column's Privacy group, without changing the sections every build has", () => {
    expect(GUARDIANS_SECTION).toMatchObject({ id: "guardians", label: "Parents and guardians", href: "/learn/settings/guardians" });
    expect(ACCOUNT_NAV_GROUPS.find((group) => group.id === "privacy")!.items.map((item) => item.label)).toEqual(["Parents and guardians", "Privacy and data"]);
    expect(ACCOUNT_SECTIONS.some((section) => section.id === "guardians")).toBe(false);
    for (const path of [routes.learnGuardians(), routes.learnGuardianLink(), routes.learnGuardianRequest("rq-b72e19"), routes.learnGuardian("lk-0f00ba12")]) {
      expect(activeAccountSection(path)).toBe("guardians");
    }
    expect(accountSectionLabel("guardians")).toBe("Parents and guardians");
  });

  it("marks the section in the settings column and goes back to it from a request, a guardian or the code page", async () => {
    signIn();
    renderSettings(<LinkCodePage />, routes.learnGuardianLink());
    const column = screen.getByRole("navigation", { name: "Settings and account" });
    expect(within(column).getByRole("link", { name: "Parents and guardians" })).toHaveAttribute("aria-current", "location");
    const back = document.querySelector(".acc__back")!;
    expect(back).toHaveTextContent("Parents and guardians");
    expect(back).toHaveAttribute("href", routes.learnGuardians());
  });

  it("keeps focus on the settings column's link when the section's route group mounts the column again", async () => {
    signIn();
    const column = () => within(screen.getByRole("navigation", { name: "Settings and account" }));
    // Privacy and data → Parents and guardians: the column mounts again (a route group of its own).
    const first = renderSettings(<PrivacySettings />, routes.learnSettings("privacy"));
    const link = column().getByRole("link", { name: "Parents and guardians" });
    link.focus();
    fireEvent.click(link);
    first.unmount();
    const second = renderSettings(<GuardiansPage />, routes.learnGuardians());
    expect(column().getByRole("link", { name: "Parents and guardians" })).toHaveFocus();
    // And back: the other section's link.
    const back = column().getByRole("link", { name: "Privacy and data" });
    back.focus();
    fireEvent.click(back);
    second.unmount();
    const third = renderSettings(<PrivacySettings />, routes.learnSettings("privacy"));
    expect(column().getByRole("link", { name: "Privacy and data" })).toHaveFocus();
    third.unmount();
    // Only once, and never without a column link: a fresh page leaves focus where the browser puts it.
    renderSettings(<GuardiansPage />, routes.learnGuardians());
    expect(document.body).toHaveFocus();
  });

  it("shows a live row on the Settings overview and one on Privacy and data", async () => {
    signIn();
    const overview = renderSettings(<SettingsOverview />, routes.learnSettings());
    expect(await screen.findByRole("link", { name: /Parents and guardians\s*2 linked/ })).toHaveAttribute("href", routes.learnGuardians());
    overview.unmount();
    renderSettings(<PrivacySettings />, routes.learnSettings("privacy"));
    expect(screen.getByRole("link", { name: /Parents and guardians\s*Who can see your progress/ })).toHaveAttribute("href", routes.learnGuardians());
  });

  it("puts one line on the Dashboard only while a request waits, linking to it", async () => {
    signIn();
    const quiet = renderSettings(<GuardiansPage />);
    await scenario("A request waiting, with one parent linked");
    quiet.unmount();
    const home = renderHome();
    const notice = (await screen.findByText("Priya Nair")).closest(".lnotice")!;
    expect(notice).toHaveTextContent("Priya Nair asked to link as your parent.");
    expect(within(notice as HTMLElement).getByRole("link", { name: "Review Priya Nair’s request" })).toHaveAttribute("href", routes.learnGuardianRequest("rq-b72e19"));
    home.unmount();

    // Two waiting: one line for both, to the section.
    const section = renderSettings(<GuardiansPage />);
    await scenario("Every state at once");
    section.unmount();
    renderHome();
    const both = (await screen.findByText("2 parents or guardians")).closest(".lnotice")!;
    expect(both).toHaveTextContent("2 parents or guardians asked to link with you.");
    expect(within(both as HTMLElement).getByRole("link", { name: "Review the requests" })).toHaveAttribute("href", routes.learnGuardians());
  });

  it("gives the Dashboard line's Review link at least 4.5:1 on the notice's amber tint, in both themes", () => {
    const tokens = readFileSync(resolve(import.meta.dirname, "../../../../packages/theme/src/tokens.css"), "utf8");
    const learn = readFileSync(resolve(import.meta.dirname, "../app/learn/learn.css"), "utf8");
    expect(learn).toMatch(/\.lnotice__go \{[^}]*color: var\(--accent-deep-text\)/);
    const dark = tokens.indexOf('[data-theme="dark"]');
    expect(dark).toBeGreaterThan(0);
    const value = (name: string, from: number) => {
      const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(tokens.slice(from));
      if (!match) throw new Error(`no --${name}`);
      return match[1]!;
    };
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
      return (x! + 0.05) / (y! + 0.05);
    };
    expect(ratio(value("accent-deep-text", 0), value("amber-tint", 0))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(value("accent-deep-text", dark), value("amber-tint", dark))).toBeGreaterThanOrEqual(4.5);
    // What the accent gave on the tint before (light).
    expect(ratio(value("accent-text", 0), value("amber-tint", 0))).toBeLessThan(4.5);
  });

  it("puts nothing on the Dashboard for the sample student's default, or when no request waits", async () => {
    signIn();
    renderHome();
    await screen.findByRole("heading", { level: 1, name: /Welcome back/ });
    // Once the sample has loaded (two guardians linked, nothing waiting), the line never comes.
    await act(async () => {
      await loadStudentSample();
    });
    expect(screen.queryByText(/asked to link/)).toBeNull();
  });

  it("links the checkout confirmation's invitation to the section (SG17)", async () => {
    signIn();
    await placeOrder("jo.park@example.com");
    render(
      <AppProviders>
        <DemoConfirmation />
      </AppProviders>,
    );
    expect(await screen.findByRole("link", { name: /Manage parents and guardians/ })).toHaveAttribute("href", routes.learnGuardians());
    expect(screen.getByRole("link", { name: /Preview the invitation email/ })).toBeInTheDocument();
  });
});

describe("the section (T1–T4, T9, T13)", () => {
  it("explains linking to a new account with no one linked (T1), with no sample shown", async () => {
    signIn(NEW_STUDENT);
    renderSettings(<GuardiansPage />);
    // The groups show their loading state until the fixture environment's sample module has loaded.
    await screen.findByText("No one is linked to your account.");
    const group = screen.getByRole("region", { name: "Your parents and guardians" });
    expect(group).toHaveTextContent("They send a request to your email address.");
    expect(group).toHaveTextContent("You make a one-time code and give it to them.");
    expect(group).toHaveTextContent("Practice, Mock and test results, Course progress, Study days, What you finished");
    expect(within(group).getByRole("heading", { name: "Never shared, whatever you choose" })).toBeInTheDocument();
    expect(within(group).getByRole("link", { name: "Link with a code" })).toHaveAttribute("href", routes.learnGuardianLink());
    for (const name of ["Waiting for you", "Links you started", "Ended and not accepted"]) expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.queryByText("Rosa Calder")).toBeNull();
    expect(screen.queryByText(/Synthetic student-side guardian fixture/)).toBeNull();
  });

  it("starts the sample student with two guardians who see different things, each labelled as sample", async () => {
    signIn();
    renderSettings(<GuardiansPage />);
    await screen.findByRole("link", { name: /^Rosa Calder/ });
    const group = screen.getByRole("region", { name: "Your parents and guardians" });
    const rows = within(group).getAllByRole("link");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Rosa Calder\s*Parent\s*Sample\s*rosa\.calder@example\.com · Since 2 December 2026 · Sees 5 of 5$/),
      expect.stringMatching(/^Daniel Osei\s*Guardian\s*Sample\s*daniel\.osei@example\.com · Since 4 December 2026 · Sees Practice, Course progress$/),
    ]);
    expect(rows[0]).toHaveAttribute("href", routes.learnGuardian(linkIdFor("rq-a41c7e")));
    expect(group).toHaveTextContent("none of them sees the others");
    expect(screen.getByText(/Synthetic student-side guardian fixture/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Link with a code" })).toHaveAttribute("href", routes.learnGuardianLink());
  });

  it("shows every state at once: waiting, linked, a code, an open invitation, and what ended or wasn't accepted", async () => {
    signIn();
    renderSettings(<GuardiansPage />);
    await scenario("Every state at once");
    const waiting = await screen.findByRole("region", { name: "Waiting for you" });
    expect(within(waiting).getAllByRole("link", { name: /^Review / }).map((link) => link.getAttribute("aria-label"))).toEqual(["Review Priya Nair’s request", "Review Tom Reyes’s request"]);
    expect(waiting).toHaveTextContent("Only accept a request from someone you know.");
    expect(waiting).toHaveTextContent("Open until 20 December 2026");
    expect(within(waiting).getAllByText("Prototype default").length).toBeGreaterThan(0);

    const started = screen.getByRole("region", { name: "Links you started" });
    expect(started).toHaveTextContent("Your one-time code H4RT-8NVE");
    expect(started).toHaveTextContent("Works once, until 9 December 2026, 09:15");
    expect(started).toHaveTextContent("lena.calder@example.com");
    expect(started).toHaveTextContent("Invited with your Student Plan order DEMO-GL-7Q2K · Sent 8 December 2026 · Open until 22 December 2026");
    expect(within(started).getByRole("button", { name: "Cancel invitation to lena.calder@example.com" })).toBeInTheDocument();

    // Newest first, each with its day only; who ended a link is never said (SG8).
    const ended = screen.getByRole("region", { name: "Ended and not accepted" });
    const lines = within(ended)
      .getAllByRole("listitem")
      .map((item) => [...item.querySelectorAll("p")].map((line) => line.textContent).join(" | "));
    expect(lines).toEqual([
      "Your code Q7WC-2ZHU | Code expired · 6 December 2026",
      "j.reyes@example.comSample | Invitation not accepted · 3 December 2026",
      "Marco BellSample | Request declined · 3 December 2026",
      "k.nair@example.comSample | Invitation cancelled · 2 December 2026",
      "Ola MensahSample | Link ended · 30 November 2026",
      "Ines LaurentSample | Request expired · 25 November 2026",
    ]);
    expect(ended).not.toHaveTextContent(/ended by|you ended|they ended/i);
  });

  it("loads and fails each group on its own, keeps the page usable, and tries again (T15, T16)", async () => {
    signIn();
    renderSettings(<GuardiansPage />);
    await screen.findByRole("region", { name: "Your parents and guardians" });
    act(() => savePreview({ sections: "loading" }));
    expect(await screen.findAllByRole("status")).not.toHaveLength(0);
    expect(screen.getByText("Loading your parents and guardians")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Parents and guardians" })).toBeInTheDocument();

    act(() => savePreview({ sections: "error" }));
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.map((alert) => alert.querySelector("b")!.textContent)).toEqual([
      "Waiting for you didn’t load.",
      "Your parents and guardians didn’t load.",
      "Links you started didn’t load.",
      "Ended and not accepted didn’t load.",
    ]);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(within(alerts[1]!).getByRole("button", { name: "Try again" }));
    // The button goes while the group loads again: focus waits on the group's title, not the page body.
    expect(screen.getByRole("heading", { level: 2, name: "Your parents and guardians" })).toHaveFocus();
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    vi.useRealTimers();
    expect(screen.getByRole("region", { name: "Your parents and guardians" })).toHaveTextContent("Rosa Calder");
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    // Loaded: on the loaded group's title.
    expect(screen.getByRole("heading", { level: 2, name: "Your parents and guardians" })).toHaveFocus();
  });
});

describe("reviewing a request (T5–T7, J1–J5)", () => {
  async function openRequest(id = "rq-b72e19") {
    signIn();
    const section = renderSettings(<GuardiansPage />);
    await scenario("A request waiting, with one parent linked");
    section.unmount();
    return renderSettings(<RequestReview requestId={id} />, routes.learnGuardianRequest(id));
  }

  it("says who is asking, warns to accept only someone known, and starts with all five ticked (G21)", async () => {
    await openRequest();
    expect(await screen.findByRole("heading", { level: 1, name: "Review a request" })).toBeInTheDocument();
    expect(screen.getByText("Priya Nair would like to link with you as your parent.")).toBeInTheDocument();
    expect(screen.getByText("Signs in with priya.nair@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Only accept if you know them\./)).toBeInTheDocument();
    const choices = screen.getByRole("group", { name: "What Priya Nair can see" });
    const boxes = within(choices).getAllByRole("checkbox");
    expect(boxes.map((box) => box.getAttribute("aria-checked"))).toEqual(["true", "true", "true", "true", "true"]);
    expect(within(choices).getByRole("checkbox", { name: "Study days" })).toHaveAccessibleDescription("Which days you studied each week. Never the time of day or how long.");
    expect(screen.getByRole("heading", { name: "Always shared, while you’re linked" })).toBeInTheDocument();
    expect(screen.getByText("Any other parent or guardian linked to you")).toBeInTheDocument();
  });

  it("links with the categories the student kept, then opens that guardian's page with a message (J1)", async () => {
    await openRequest();
    const choices = await screen.findByRole("group", { name: "What Priya Nair can see" });
    fireEvent.click(within(choices).getByRole("checkbox", { name: "Study days" }));
    fireEvent.click(within(choices).getByRole("checkbox", { name: "Mock and test results" }));
    fireEvent.click(screen.getByRole("button", { name: "Accept and link" }));
    const linkId = linkIdFor("rq-b72e19");
    expect(nav.push).toHaveBeenCalledWith(routes.learnGuardian(linkId));
    const link = storedLinks().books![SAMPLE_OWNER]!.relationships.find((item) => item.id === linkId)!;
    expect(link.sharing).toEqual(["practice", "completion", "finished"]);
    cleanup();

    renderSettings(<GuardianPage linkId={linkId} />, routes.learnGuardian(linkId));
    expect(await screen.findByRole("heading", { level: 1, name: "Priya Nair" })).toBeInTheDocument();
    expect(screen.getByText("You’re linked with Priya Nair. They see what’s listed as shared below.")).toBeInTheDocument();
    expect(screen.getByText("Linked as your parent since 8 December 2026, after their request.")).toBeInTheDocument();
    const sees = screen.getByRole("region", { name: "What Priya Nair can see" });
    expect(within(sees).getAllByRole("listitem").map((row) => row.querySelector(".gl-row__title")!.textContent)).toEqual([
      "Practice Shared",
      "Mock and test results Not shared",
      "Course progress Shared",
      "Study days Not shared",
      "What you finished Shared",
    ]);
    expect(screen.getByRole("region", { name: "History" })).toHaveTextContent(/You accepted.*Priya Nair sent a request/);
    // 1B.12C, not built here: the sharing form and End link.
    expect(screen.queryByRole("button", { name: /End link/ })).toBeNull();
    expect(within(sees).queryByRole("checkbox")).toBeNull();
  });

  it("confirms a decline, then lists it as declined, never telling the guardian it was declined (J2)", async () => {
    await openRequest();
    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Decline Priya Nair’s request?" });
    expect(dialog).toHaveTextContent("They’ll see that the request wasn’t accepted, not that you declined it.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Decline request" }));
    expect(nav.push).toHaveBeenCalledWith(routes.learnGuardians());
    cleanup();

    renderSettings(<GuardiansPage />);
    expect(await screen.findByText("You declined Priya Nair’s request. They’ll see it wasn’t accepted.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Waiting for you" })).toBeNull();
    expect(screen.getByRole("region", { name: "Ended and not accepted" })).toHaveTextContent("Priya NairSampleRequest declined · 8 December 2026");
  });

  it("fails once when the reviewer asks, changing nothing, then works (error and retry)", async () => {
    await openRequest();
    act(() => savePreview({ failNext: true }));
    fireEvent.click(await screen.findByRole("button", { name: "Accept and link" }));
    expect(await screen.findByText("We couldn’t accept the request. Nothing changed. Try again.")).toBeInTheDocument();
    expect(nav.push).not.toHaveBeenCalled();
    expect(storedLinks().books![SAMPLE_OWNER]!.relationships.some((item) => item.kind === "link" && item.id === linkIdFor("rq-b72e19"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Accept and link" }));
    expect(nav.push).toHaveBeenCalledWith(routes.learnGuardian(linkIdFor("rq-b72e19")));
  });

  it("shows the request's outcome on a direct link or reload once it has been answered or has lapsed", async () => {
    await openRequest();
    fireEvent.click(await screen.findByRole("button", { name: "Accept and link" }));
    cleanup();
    renderSettings(<RequestReview requestId="rq-b72e19" />, routes.learnGuardianRequest("rq-b72e19"));
    expect(await screen.findByRole("heading", { level: 1, name: "You’ve answered this request" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Priya Nair’s page" })).toHaveAttribute("href", routes.learnGuardian(linkIdFor("rq-b72e19")));
    cleanup();

    // A request that lapsed on its own (Ines Laurent, sent 10 November, open until 24 November).
    renderSettings(<GuardiansPage />);
    await scenario("Ended and not accepted");
    cleanup();
    renderSettings(<RequestReview requestId="rq-d15a83" />, routes.learnGuardianRequest("rq-d15a83"));
    expect(await screen.findByRole("heading", { level: 1, name: "This request has expired" })).toBeInTheDocument();
    expect(screen.getByText(/It stopped waiting on 25 November 2026, so nothing was shared\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept and link" })).toBeNull();
  });

  it("shows one 'not available' for a withdrawn, unknown or another account's request (T14)", async () => {
    await openRequest();
    // The guardian withdraws it.
    fireEvent.click(within(await screen.findByRole("complementary", { name: "Simulate the guardian’s side" })).getByRole("button", { name: "Cancel it as Priya Nair" }));
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn’t available" })).toBeInTheDocument();
    cleanup();
    for (const id of ["rq-zzzz99", "%E0%A4%A", "lk-39cfcaba"]) {
      const page = renderSettings(<RequestReview requestId={id} />, routes.learnGuardianRequest(id));
      expect(await screen.findByRole("heading", { level: 1, name: "This link isn’t available" })).toBeInTheDocument();
      expect(screen.getByText("It may have ended, or the address may be wrong.")).toBeInTheDocument();
      page.unmount();
    }
    // Another account in the same tab never sees this account's requests (Rosa's is in the sample account's book).
    signIn(NEW_STUDENT);
    renderSettings(<RequestReview requestId="rq-a41c7e" />, routes.learnGuardianRequest("rq-a41c7e"));
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn’t available" })).toBeInTheDocument();
  });
});

describe("link with a code (T8, J6, J11–J13)", () => {
  function clipboard() {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    return writeText;
  }

  it("makes a one-time code with the categories chosen first, copies it, replaces it and cancels it", async () => {
    signIn(NEW_STUDENT);
    const writeText = clipboard();
    renderSettings(<LinkCodePage />, routes.learnGuardianLink());
    expect(await screen.findByRole("heading", { level: 2, name: "How it works" })).toBeInTheDocument();
    expect(screen.getByText(/It works once, for 24 hours/)).toBeInTheDocument();
    const choices = screen.getByRole("group", { name: "What they’ll see" });
    fireEvent.click(within(choices).getByRole("checkbox", { name: "Practice" }));
    fireEvent.click(screen.getByRole("button", { name: "Make a code" }));

    expect(await screen.findByText("Code made. Give it to your parent or guardian.")).toBeInTheDocument();
    const value = document.querySelector(".gl-code__value")!;
    const first = value.textContent!;
    expect(first).toMatch(/^[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$/);
    expect(value).toHaveAttribute("tabindex", "-1");
    await waitFor(() => expect(value).toHaveFocus());
    expect(screen.getByText("Whoever uses it sees: Mock and test results, Course progress, Study days, What you finished.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(first));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Make a new code" }));
    expect(await screen.findByText("New code made. The old one no longer works.")).toBeInTheDocument();
    const second = document.querySelector(".gl-code__value")!.textContent!;
    expect(second).not.toBe(first);
    const owner = ownerForEmail(NEW_STUDENT.email);
    const codes = JSON.parse(window.sessionStorage.getItem(GUARDIAN_LINKS_KEY)!).books[owner].codes as { state: string; sharing: string[] }[];
    expect(codes.map((code) => code.state)).toEqual(["cancelled", "valid"]);
    expect(codes[1]!.sharing).toEqual(["results", "completion", "days", "finished"]);

    fireEvent.click(screen.getByRole("button", { name: "Cancel code" }));
    expect(await screen.findByText("Code cancelled. It no longer works.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Make a code" })).toBeInTheDocument();
  });

  it("tells the student who used the code, links them with exactly those categories, and lists the code in the section", async () => {
    signIn(NEW_STUDENT);
    clipboard();
    renderSettings(<LinkCodePage />, routes.learnGuardianLink());
    fireEvent.click(within(await screen.findByRole("group", { name: "What they’ll see" })).getByRole("checkbox", { name: "Study days" }));
    fireEvent.click(screen.getByRole("button", { name: "Make a code" }));
    await screen.findByText("Code made. Give it to your parent or guardian.");
    fireEvent.click(within(sim()).getByRole("button", { name: "Enter it as Rosa Calder" }));
    expect(await screen.findByText(/Rosa Calder linked with your last code on 8 December 2026\./)).toBeInTheDocument();
    const linkHref = screen.getByRole("link", { name: "Open their page" }).getAttribute("href")!;
    cleanup();

    renderSettings(<GuardianPage linkId={decodeURIComponent(linkHref.split("/").pop()!)} />, linkHref);
    expect(await screen.findByText(/Linked as your parent since .*, with your code\./)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "What Rosa Calder can see" })).toHaveTextContent("Study days Not shared");
  });

  it("says when the last code lapsed", async () => {
    signIn(NEW_STUDENT);
    renderSettings(<LinkCodePage />, routes.learnGuardianLink());
    fireEvent.click(await screen.findByRole("button", { name: "Make a code" }));
    await screen.findByText("Code made. Give it to your parent or guardian.");
    fireEvent.click(within(sim()).getByRole("button", { name: "Let it expire" }));
    expect(await screen.findByText("Your last code has expired, so it no longer works. Make a new one below.")).toBeInTheDocument();
    expect(within(sim()).getByText("No code works now. Make one on Link with a code.")).toBeInTheDocument();
  });

  it("fails once to make a code when the reviewer asks, making nothing", async () => {
    signIn(NEW_STUDENT);
    renderSettings(<LinkCodePage />, routes.learnGuardianLink());
    await screen.findByRole("button", { name: "Make a code" });
    act(() => savePreview({ failNext: true }));
    fireEvent.click(screen.getByRole("button", { name: "Make a code" }));
    expect(await screen.findByText("We couldn’t make a code. Nothing was made. Try again.")).toBeInTheDocument();
    expect(document.querySelector(".gl-code__value")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Make a code" }));
    expect(await screen.findByText("Code made. Give it to your parent or guardian.")).toBeInTheDocument();
  });
});

describe("checkout invitations in the section (T9, J7–J10)", () => {
  const stored = (): readonly CheckoutInvitation[] => guardianInviteStore().read().invitations;

  it("records which account paid, with the token and price unchanged, for every order with an address", async () => {
    signIn();
    await placeOrder("jo.park@example.com");
    await placeOrder("sam.morgan@example.com");
    await waitFor(() => expect(stored()).toHaveLength(2));
    expect(stored().map((item) => item.owner)).toEqual([SAMPLE_OWNER, SAMPLE_OWNER]);
    expect(stored()[0]!.token).toMatch(/^iv-[0-9a-f]{10}$/);

    renderSettings(<GuardiansPage />);
    await screen.findByRole("button", { name: "Cancel invitation to jo.park@example.com" });
    const started = screen.getByRole("region", { name: "Links you started" });
    expect(within(started).getByRole("button", { name: "Cancel invitation to sam.morgan@example.com" })).toBeInTheDocument();
    expect(started).toHaveTextContent(`Invited with your Student Plan order ${stored()[0]!.ref}`);
    expect(screen.getAllByText("Open")).toHaveLength(2);
  });

  it("cancels an open invitation after a confirmation, so the portal reads it as unknown and the confirmation no longer says it was sent (SG10)", async () => {
    signIn();
    await placeOrder("jo.park@example.com");
    await waitFor(() => expect(stored()).toHaveLength(1));
    const token = stored()[0]!.token;
    expect(invitationStatus(SAMPLE_FAMILY, token, {}, openInvitations(stored())).status).toBe("open");

    renderSettings(<GuardiansPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel invitation to jo.park@example.com" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Cancel the invitation to jo.park@example.com?" });
    expect(dialog).toHaveTextContent("jo.park@example.com won’t be able to use it. Nothing about you was shared. Your Student Plan isn’t affected.");
    expect(within(dialog).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel invitation" }));
    expect(await screen.findByText("The invitation to jo.park@example.com was cancelled. It won’t work if they open it.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Links you started" })).toBeNull();
    expect(screen.getByRole("region", { name: "Ended and not accepted" })).toHaveTextContent("jo.park@example.comInvitation cancelled");

    expect(stored()[0]).toMatchObject({ token, owner: SAMPLE_OWNER, cancelled: "2026-12-08" });
    expect(invitationStatus(SAMPLE_FAMILY, token, {}, openInvitations(stored())).status).toBe("unknown");
    cleanup();
    render(
      <AppProviders>
        <DemoConfirmation />
      </AppProviders>,
    );
    expect(await screen.findByText(/No plan is activated/)).toBeInTheDocument();
    expect(screen.queryByText("Your parent or guardian is invited")).toBeNull();
  });

  it("links the invited guardian with all five when they accept, from your checkout (G21's default)", async () => {
    signIn();
    await placeOrder("jo.park@example.com");
    await waitFor(() => expect(stored()).toHaveLength(1));
    renderSettings(<GuardiansPage />);
    fireEvent.click(await within(await screen.findByRole("complementary", { name: "Simulate the guardian’s side" })).findByRole("button", { name: "Accept as Jo Park" }));
    const group = await screen.findByRole("region", { name: "Your parents and guardians" });
    expect(group).toHaveTextContent(/Jo Park\s*Parent\s*jo\.park@example\.com · Since 8 December 2026 · Sees 5 of 5/);
  });

  it("keeps each account's invitations and links to itself (account switching)", async () => {
    signIn();
    await placeOrder("jo.park@example.com");
    await waitFor(() => expect(stored()).toHaveLength(1));
    const sample = renderSettings(<GuardiansPage />);
    await scenario("A request waiting, with one parent linked");
    await screen.findByRole("region", { name: "Waiting for you" });
    sample.unmount();

    signIn(NEW_STUDENT);
    const other = renderSettings(<GuardiansPage />);
    expect(await screen.findByText("No one is linked to your account.")).toBeInTheDocument();
    expect(screen.queryByText("jo.park@example.com")).toBeNull();
    expect(screen.queryByText("Priya Nair")).toBeNull();
    other.unmount();

    signIn();
    renderSettings(<GuardiansPage />);
    expect(await screen.findByRole("region", { name: "Waiting for you" })).toHaveTextContent("Priya Nair");
    expect(screen.getByRole("region", { name: "Links you started" })).toHaveTextContent("jo.park@example.com");
  });
});

/** One demo Student Plan order (Plus, one subject, with its Predicted Papers choice), paid, with this guardian address. */
async function placeOrder(address: string) {
  const params = new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", subject: "mathematics-0580", answers: "variants:v2" });
  const result = planCheckoutFromParams({ get: (key) => params.get(key) }, planAddonOffer);
  if (!result.ok) throw new Error(result.reason);
  const { snapshot, selection } = result;
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const checkout = render(
    <AppProviders>
      <CheckoutFlow plan={{ snapshot, changeHref: "/pricing", here: planCheckoutHref({ board: snapshot.board, level: snapshot.level, plan: snapshot.planId, selection }) }} />
    </AppProviders>,
  );
  fireEvent.change(screen.getByLabelText(/Parent or guardian email/), { target: { value: address } });
  fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
  await act(async () => {
    vi.advanceTimersByTime(DEMO_PROCESSING_MS);
  });
  vi.useRealTimers();
  checkout.unmount();
  expect(window.sessionStorage.getItem(GUARDIAN_INVITES_KEY)).not.toBeNull();
}
