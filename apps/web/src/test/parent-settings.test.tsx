import { ChildAccess } from "@/components/parent/child-access";
import { ChildrenPage } from "@/components/parent/children-page";
import { NotificationsPage } from "@/components/parent/notifications-page";
import { EmailSettings, NotificationSettings, PrivacySettings, ProfileSettings, SettingsOverview } from "@/components/parent/guardian-settings";
import { childPageHref, parentLocation, SETTINGS_PAGES, settingsHref, SIGN_IN_HREF } from "@/components/parent/nav-config";
import { PARENT_PREVIEW_KEY, useParentUi, type GuardianScenario, type SectionMode } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { NEVER_SHARED } from "@/components/parent/sharing";
import { GuardianSignIn } from "@/components/parent/sign-in";
import { AppProviders } from "@/components/providers";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The guardian's own Settings and relationship management (Phase 1D.6): the overview, Profile (name
 * and the descriptive Parent/Guardian label), Email and sign-in (a simulated change proved with a
 * one-time code, no password), Notification settings (in-app only; preferences narrow and never
 * show more than a child shares), Privacy and data (honest "not available yet"), and Children as the
 * one place to manage links: invitations to the guardian, and ending access without implying a plan
 * cancellation, refund or account deletion. Synthetic family only (PC_FIXTURES=1 in tests).
 */

const nav = vi.hoisted(() => ({ pathname: "/parent/settings", search: "", push: vi.fn(), replace: vi.fn() }));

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
const ADDRESS = SAMPLE_FAMILY.guardian.address;
const CODE_OK = SAMPLE_FAMILY.signInCodes.works;
const CODE_EXPIRED = SAMPLE_FAMILY.signInCodes.expired;

function preview(scenario: GuardianScenario, sections: SectionMode = "ready") {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections }));
}

const tree = (page: ReactNode) => (
  <AppProviders>
    <ParentShell>{page}</ParentShell>
  </AppProviders>
);

function renderPortal(page: ReactNode, pathname = "/parent/settings") {
  nav.pathname = pathname;
  return render(tree(page));
}

/** Who is signed in and which children their view holds, beside a page. */
function ViewProbe() {
  const { view } = useParentUi();
  return (
    <p data-testid="probe">
      {view.status === "signed-in" ? `${view.guardian?.name} <${view.guardian?.address}> children: ${view.linked.map((child) => child.name).join(", ") || "none"}` : view.status}
    </p>
  );
}

const bell = () => within(document.querySelector<HTMLElement>("header.gd-top")!).getByRole("link", { name: /^Notifications/ });
const field = (label: string) => screen.getByLabelText(label, { exact: false, selector: "input" });

async function enterCode(code: string) {
  fireEvent.change(await screen.findByLabelText("6-digit code", { exact: false, selector: "input" }), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

let visits = 0;

/** Signs in through the portal's own sign-in page, as a person does (a fresh visit to the page each time). */
async function signInAs(address: string, rerender: (ui: ReactNode) => void, name?: string) {
  nav.pathname = SIGN_IN_HREF;
  visits += 1;
  rerender(
    tree(
      <>
        <GuardianSignIn key={visits} />
        <ViewProbe />
      </>,
    ),
  );
  fireEvent.change(await screen.findByLabelText("Email address", { selector: "input" }), { target: { value: address } });
  fireEvent.click(screen.getByRole("button", { name: "Send code" }));
  await enterCode(CODE_OK);
  if (name) {
    fireEvent.change(await screen.findByLabelText("Your name", { exact: false, selector: "input" }), { target: { value: name } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  }
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("layout before the guardian loads (server HTML)", () => {
  // The guardian loads after hydration. What the server sends must keep its shape, so nothing jumps when it arrives.
  it("keeps the account block's space on the Settings overview", () => {
    preview("two-children");
    const html = renderToString(tree(<SettingsOverview />));
    expect(html).toMatch(/<div class="gd-acct" aria-hidden="true"><span class="gd-acct__avatar pc-shimmer">/);
    expect(html).not.toContain("Sam Morgan");
  });

  it("puts no footer note under a skeleton on Notifications or Children", () => {
    preview("two-children");
    for (const page of [<NotificationsPage key="n" />, <ChildrenPage key="c" />]) {
      const html = renderToString(tree(page));
      expect(html).toContain('class="gd-skel"');
      expect(html).not.toContain('class="gd-note"');
    }
  });
});

describe("settings routes", () => {
  it("has a page for each part of the guardian's account, under Settings", () => {
    expect(Object.entries(SETTINGS_PAGES).map(([id, page]) => `${id} ${page.label} ${settingsHref(id as keyof typeof SETTINGS_PAGES)}`)).toEqual([
      "profile Profile /parent/settings/profile",
      "security Email and sign-in /parent/settings/security",
      "notifications Notification settings /parent/settings/notifications",
      "privacy Privacy and data /parent/settings/privacy",
    ]);
    expect(parentLocation("/parent/settings/security")).toEqual({ kind: "account", id: "settings", page: "security" });
    expect(parentLocation("/parent/settings/password")).toEqual({ kind: "other" });
  });
});

describe("the Settings overview", () => {
  it("shows who is signed in and each part of the account, with the site's theme control", async () => {
    preview("two-children");
    renderPortal(<SettingsOverview />);
    expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    const main = document.querySelector("main")!;
    expect(within(main).getByText("Sam Morgan", { selector: ".gd-acct__name" })).toBeInTheDocument();
    expect(within(main).getByText(ADDRESS, { selector: ".gd-acct__email" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Profile\s*Sam Morgan/ })).toHaveAttribute("href", "/parent/settings/profile");
    const email = screen.getByRole("link", { name: /^Email and sign-in/ });
    expect(email).toHaveAttribute("href", "/parent/settings/security");
    expect(email).toHaveTextContent("Verified · You sign in with a one-time code, no password");
    expect(screen.getByRole("link", { name: /^Notification settings/ })).toHaveTextContent("In the portal only · 3 of 3 kinds on");
    const children = screen.getByRole("link", { name: /^Children/ });
    expect(children).toHaveAttribute("href", "/parent/children");
    expect(children).toHaveTextContent("2 children linked · 1 invitation to review");
    expect(screen.getByRole("link", { name: /^Privacy and data/ })).toHaveAttribute("href", "/parent/settings/privacy");
    // Appearance is the site's own System / Light / Dark control.
    const theme = screen.getByRole("radiogroup", { name: "Colour theme" });
    expect(within(theme).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Light", "Dark", "System"]);
    fireEvent.click(within(theme).getByRole("radio", { name: /Dark/ }));
    await waitFor(() => expect(document.documentElement.dataset.themePreference).toBe("dark"));
    expect(main).not.toHaveTextContent(/Planned|password:|Change password/);
  });

  it("signs out to the guardian sign-in entry", async () => {
    preview("two-children");
    renderPortal(<SettingsOverview />);
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { level: 1, name: "See how your child’s study is going" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Notifications/ })).not.toBeInTheDocument();
  });

  it("loads and fails one section at a time", async () => {
    preview("two-children", "error");
    renderPortal(<SettingsOverview />);
    const failed = await screen.findByRole("alert");
    expect(failed).toHaveTextContent("Notifications didn’t load. The rest of the page still works.");
    expect(screen.getByRole("link", { name: /^Profile/ })).toBeInTheDocument();
    fireEvent.click(within(failed).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: /^Notification settings/ })).toBeInTheDocument();
  });
});

describe("Profile", () => {
  it("changes the display name, with an error for an empty one, and returns focus", async () => {
    preview("two-children");
    renderPortal(<ProfileSettings />, settingsHref("profile"));
    expect(await screen.findByRole("heading", { level: 1, name: "Profile" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/parent/settings");
    fireEvent.click(screen.getByRole("button", { name: "Change your display name" }));
    const name = field("Your name");
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveValue("Sam Morgan");
    fireEvent.change(name, { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Enter the name you’d like to be called.")).toBeInTheDocument();
    fireEvent.change(field("Your name"), { target: { value: "Sam Rivers" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByText(/Your name is now Sam Rivers\. Simulated in this tab: nothing is saved\./)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Change your display name" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "SR, account menu, Sam Rivers, sample guardian" })).toBeInTheDocument();
  });

  it("shows the descriptive label for each linked child, which grants nothing", async () => {
    preview("two-children");
    renderPortal(<ProfileSettings />, settingsHref("profile"));
    const labels = await screen.findByRole("group", { name: "Your label for each linked child" });
    expect(labels).toHaveTextContent(`Aisha${AISHA.label}`);
    expect(labels).toHaveTextContent(`Leo${LEO.label}`);
    expect(screen.getByText(/It’s a label only: every link shows the same information, whatever its label\./)).toBeInTheDocument();
    expect(screen.getByText("Whether you can change a label after linking isn’t decided yet.")).toBeInTheDocument();
    expect(within(labels).queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no labels to show before a child is linked", async () => {
    preview("no-children");
    renderPortal(<ProfileSettings />, settingsHref("profile"));
    expect(await screen.findByText(/No children linked yet\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "link a child" })).toHaveAttribute("href", "/parent/children/link");
  });
});

describe("Email and sign-in", () => {
  it("checks the new address before sending a code", async () => {
    preview("two-children");
    renderPortal(<EmailSettings />, settingsHref("security"));
    expect(await screen.findByText(/There’s no password for a guardian account/)).toBeInTheDocument();
    expect(screen.getByText(ADDRESS).closest(".gd-set")).toHaveTextContent("Verified");
    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    await waitFor(() => expect(field("New email address")).toHaveFocus());
    for (const [value, error] of [
      ["", "Enter your new email address."],
      ["not-an-address", "Enter an email address like name@example.com."],
      [ADDRESS.toUpperCase(), "That’s already your email address."],
    ] as const) {
      fireEvent.change(field("New email address"), { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
      expect(await screen.findByText(error)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Change email" })).toHaveFocus());
  });

  it("answers a wrong and an expired code, and can cancel the change", async () => {
    preview("two-children");
    renderPortal(<EmailSettings />, settingsHref("security"));
    fireEvent.click(await screen.findByRole("button", { name: "Change email" }));
    fireEvent.change(field("New email address"), { target: { value: "sam.new@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Check your new email" })).toHaveFocus());
    expect(screen.getByText(/Until you enter it, you still sign in with sam\.morgan@example\.com/)).toBeInTheDocument();
    await enterCode("000000");
    expect(await screen.findByText("That code isn’t right.")).toBeInTheDocument();
    await enterCode(CODE_EXPIRED);
    expect(await screen.findByText("That code has expired.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel change" }));
    const cancelled = await screen.findByText(`Email change cancelled. You still sign in with ${ADDRESS}.`);
    await waitFor(() => expect(cancelled.closest("[role=status]")).toHaveFocus());
    expect(screen.getByText(ADDRESS).closest(".gd-set")).toHaveTextContent("Verified");
  });

  it("changes the email with the right code, and keeps the account's children under the new address", async () => {
    preview("two-children");
    const { rerender } = renderPortal(
      <>
        <EmailSettings />
        <ViewProbe />
      </>,
      settingsHref("security"),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Change email" }));
    fireEvent.change(field("New email address"), { target: { value: "Sam.New@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await enterCode(CODE_OK);
    expect(await screen.findByText(/Email address changed\. You’ll sign in with sam\.new@example\.com from now on\. Simulated in this tab: nothing was sent or saved\./)).toBeInTheDocument();
    expect(screen.getByTestId("probe")).toHaveTextContent("Sam Morgan <sam.new@example.com> children: Aisha, Leo");
    // The invitation was sent to the old address, so it doesn't follow the change; the plan purchase does.
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 2 unread"));

    // Signing in again with the new address finds the same account and its children.
    fireEvent.click(screen.getAllByRole("button", { name: "Sign out" })[0]!);
    await signInAs("sam.new@example.com", rerender);
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent("Sam Morgan <sam.new@example.com> children: Aisha, Leo"));
  });

  it("never gives the account's children to a new account at the address it gave up", async () => {
    preview("two-children");
    const { rerender } = renderPortal(
      <>
        <EmailSettings />
        <ViewProbe />
      </>,
      settingsHref("security"),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Change email" }));
    fireEvent.change(field("New email address"), { target: { value: "sam.new@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await enterCode(CODE_OK);
    await screen.findByText(/Email address changed\./);
    fireEvent.click(screen.getAllByRole("button", { name: "Sign out" })[0]!);
    // The old address no longer has an account: signing in with it makes a new, empty one.
    await signInAs(ADDRESS, rerender, "Someone New");
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent(`Someone New <${ADDRESS}> children: none`));
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 1 unread"));

    // And at every later sign-in too (1D.7, PQA-001): the new account keeps its own key, never Sam's.
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await signInAs(ADDRESS, rerender);
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent(`Someone New <${ADDRESS}> children: none`));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await signInAs("sam.new@example.com", rerender);
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent("Sam Morgan <sam.new@example.com> children: Aisha, Leo"));
  });

  it("won't take another account's address, and says so only after the code", async () => {
    preview("signed-out");
    const { rerender } = renderPortal(<ViewProbe />, SIGN_IN_HREF);
    await signInAs("other.guardian@example.com", rerender, "Other Guardian");
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent("Other Guardian <other.guardian@example.com> children: none"));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await signInAs(ADDRESS, rerender);
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent("children: Aisha, Leo"));
    nav.pathname = settingsHref("security");
    rerender(
      tree(
        <>
          <EmailSettings />
          <ViewProbe />
        </>,
      ),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Change email" }));
    fireEvent.change(field("New email address"), { target: { value: "other.guardian@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByRole("heading", { name: "Check your new email" })).toBeInTheDocument();
    await enterCode(CODE_OK);
    expect(await screen.findByText(`That email address can’t be used for this account. You still sign in with ${ADDRESS}.`)).toBeInTheDocument();
    expect(screen.getByTestId("probe")).toHaveTextContent(`Sam Morgan <${ADDRESS}> children: Aisha, Leo`);
  });
});

describe("Notification settings", () => {
  it("says notifications appear only in the portal and keeps sign-in and invitation emails apart", async () => {
    preview("two-children");
    renderPortal(<NotificationSettings />, settingsHref("notifications"));
    expect(await screen.findByRole("heading", { level: 1, name: "Notification settings" })).toBeInTheDocument();
    const where = screen.getByRole("region", { name: "Where notifications appear" });
    expect(where).toHaveTextContent("In the portalOn");
    expect(where).toHaveTextContent("Email, text, push and WhatsAppNot available");
    expect(screen.getByRole("region", { name: "Emails that aren’t notifications" })).toHaveTextContent("these settings don’t change them. No email is sent in this prototype.");
    expect(screen.getByText(/Prototype defaults, not decided yet/)).toBeInTheDocument();
    expect(document.querySelector("main")).not.toHaveTextContent(/We’ll email you|by text message|push notification to/i);
  });

  it("turns a kind off and on, and the bell follows", async () => {
    preview("two-children");
    renderPortal(<NotificationSettings />, settingsHref("notifications"));
    const results = await screen.findByRole("checkbox", { name: "New results" });
    expect(screen.getAllByRole("checkbox").map((box) => [box.getAttribute("aria-checked"), box.textContent])).toHaveLength(3);
    expect(results).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 3 unread"));
    fireEvent.click(results);
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 1 unread"));
    expect(results).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("checkbox", { name: "Links and invitations" }));
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, none unread"));
    fireEvent.click(results);
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 2 unread"));
  });

  it("never shows more than a child shares, whatever is turned on", async () => {
    preview("shares-nothing");
    renderPortal(<NotificationSettings />, settingsHref("notifications"));
    expect(await screen.findByRole("checkbox", { name: "New results" })).toHaveAttribute("aria-checked", "true");
    // Aisha shares nothing: only Leo's new result and the invitation count.
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications, 2 unread"));
  });

  it("fails on its own with Try again", async () => {
    preview("two-children", "error");
    renderPortal(<NotificationSettings />, settingsHref("notifications"));
    const failed = await screen.findByRole("alert");
    expect(failed).toHaveTextContent("What you’re told about didn’t load.");
    expect(screen.getByRole("region", { name: "Where notifications appear" })).toBeInTheDocument();
    fireEvent.click(within(failed).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("checkbox", { name: "New results" })).toBeInTheDocument();
  });
});

describe("Privacy and data", () => {
  it("says what the guardian can see is each child's choice, and offers no export or deletion yet", async () => {
    preview("two-children");
    renderPortal(<PrivacySettings />, settingsHref("privacy"));
    expect(await screen.findByRole("heading", { level: 1, name: "Privacy and data" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Children/ })).toHaveAttribute("href", "/parent/children");
    for (const item of NEVER_SHARED) expect(screen.getByText(item)).toBeInTheDocument();
    const data = screen.getByRole("region", { name: "Your information" });
    expect(within(data).getAllByText("Not available yet")).toHaveLength(2);
    expect(within(data).queryByRole("button")).not.toBeInTheDocument();
    expect(data).toHaveTextContent("To stop seeing a child’s information, end access in Children.");
  });
});

describe("Children: invitations to you and ending access", () => {
  it("lists invitations to the guardian's address without naming the student", async () => {
    preview("two-children");
    renderPortal(<ChildrenPage />, "/parent/children");
    const invited = await screen.findByRole("list", { name: "Invitations to you" });
    const rows = within(invited).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Waiting for you");
    expect(within(rows[0]!).getByRole("link", { name: "Review the invitation sent on 12 December 2026" })).toHaveAttribute("href", "/parent/invitation/iv-8d31b6c05e");
    expect(rows[1]).toHaveTextContent("Expired");
    expect(rows[1]).toHaveTextContent(/Sent 16 November 2026 · Ran out of time on/);
    expect(within(rows[1]!).queryByRole("link")).not.toBeInTheDocument();
    expect(invited).not.toHaveTextContent(/Maya|Jonah|p\.sample/);
  });

  it("drops an invitation once its child is linked", async () => {
    preview("all-states");
    renderPortal(<ChildrenPage />, "/parent/children");
    const invited = await screen.findByRole("list", { name: "Invitations to you" });
    expect(within(invited).getAllByRole("listitem").map((row) => row.textContent)).toEqual([expect.stringMatching(/^Invitation from a PapaCambridge studentExpired/)]);
  });

  it("moves focus to the Children title after ending access, since End access leaves with its page", async () => {
    preview("two-children");
    const { rerender } = renderPortal(<ChildAccess linkId={AISHA.id} />, childPageHref(AISHA.id, "access"));
    fireEvent.click(await screen.findByRole("button", { name: "End access to Aisha" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End access to Aisha?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "End access" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/parent/children"));
    // The router's navigation, as the app makes it: the same portal, now showing Children.
    nav.pathname = "/parent/children";
    rerender(tree(<ChildrenPage key="children" />));
    const title = await screen.findByRole("heading", { level: 1, name: "Children" });
    await waitFor(() => expect(title).toHaveFocus());
    expect(within(screen.getByRole("list", { name: "Ended links" })).getByText("Aisha")).toBeInTheDocument();

    // Only once: opening Children again another way leaves focus alone.
    rerender(tree(<ChildAccess key="access" linkId={LEO.id} />));
    await screen.findByRole("button", { name: "End access to Leo" });
    rerender(tree(<ChildrenPage key="children-again" />));
    await screen.findByRole("heading", { level: 1, name: "Children" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole("heading", { level: 1, name: "Children" })).not.toHaveFocus();
  });

  it("explains that ending access ends only what the guardian sees", async () => {
    preview("two-children");
    renderPortal(<ChildAccess linkId={AISHA.id} />, childPageHref(AISHA.id, "access"));
    expect(await screen.findByText(/It only ends what you can see: it doesn’t close Aisha’s account, cancel a Student Plan or give a refund\./)).toBeInTheDocument();
    expect(document.querySelector("main")).not.toHaveTextContent(/you can change what|grant|ask for more/i);
  });
});

/** Each account's links, and probe controls that act as the portal does (end access, sign out). */
function LinksProbe() {
  const { view, act, signOut } = useParentUi();
  return (
    <>
      <p data-testid="links">
        {view.status === "signed-in"
          ? `${view.guardian?.name}: linked ${view.linked.map((child) => child.name).join(", ") || "none"}; ended ${view.ended.map((child) => child.name).join(", ") || "none"}; sharing ${JSON.stringify(view.sharing)}`
          : view.status}
      </p>
      <button type="button" onClick={() => act({ type: "end", linkId: AISHA.id })}>
        Probe: end Aisha
      </button>
      <button type="button" onClick={signOut}>
        Probe: sign out
      </button>
    </>
  );
}

describe("signing out and in again (1D.7)", () => {
  const links = () => screen.getByTestId("links");
  const signOutNow = () => fireEvent.click(screen.getByRole("button", { name: "Probe: sign out" }));
  /** Back to the probe, as the portal shows a page after sign-in. */
  const showProbe = (rerender: (ui: ReactNode) => void, page: ReactNode = null) => {
    nav.pathname = "/parent";
    rerender(
      tree(
        <>
          {page}
          <LinksProbe />
        </>,
      ),
    );
  };

  it("keeps an ended link ended, and the student's sharing, across sign-out (PQA-002)", async () => {
    preview("ended");
    const { rerender } = renderPortal(<LinksProbe />, "/parent");
    await waitFor(() => expect(links()).toHaveTextContent(/^Sam Morgan: linked Aisha; ended Leo;/));
    signOutNow();
    await signInAs(ADDRESS, rerender);
    showProbe(rerender);
    await waitFor(() => expect(links()).toHaveTextContent(/^Sam Morgan: linked Aisha; ended Leo;/));

    cleanupStorage("shares-less");
    const shares = renderPortal(<LinksProbe />, "/parent");
    const before = await waitFor(() => {
      const text = links().textContent ?? "";
      expect(text).toMatch(/sharing \{"lk-/);
      return text;
    });
    signOutNow();
    await signInAs(ADDRESS, shares.rerender);
    showProbe(shares.rerender);
    await waitFor(() => expect(links()).toHaveTextContent(before));
  });

  it("keeps access the guardian ended themselves ended, and another account never sees it", async () => {
    preview("two-children");
    const { rerender } = renderPortal(<LinksProbe />, "/parent");
    await waitFor(() => expect(links()).toHaveTextContent(/linked Aisha, Leo; ended none/));
    fireEvent.click(screen.getByRole("button", { name: "Probe: end Aisha" }));
    await waitFor(() => expect(links()).toHaveTextContent(/linked Leo; ended Aisha/));
    signOutNow();
    await signInAs("other.guardian@example.com", rerender, "Other Guardian");
    showProbe(rerender);
    await waitFor(() => expect(links()).toHaveTextContent("Other Guardian: linked none; ended none; sharing {}"));
    signOutNow();
    await signInAs(ADDRESS, rerender);
    showProbe(rerender);
    await waitFor(() => expect(links()).toHaveTextContent(/^Sam Morgan: linked Leo; ended Aisha;/));
  });

  it("ends a pending email change at sign-out, and never shows it to the next account (PQA-004)", async () => {
    preview("two-children");
    const { rerender } = renderPortal(
      <>
        <EmailSettings />
        <LinksProbe />
      </>,
      settingsHref("security"),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Change email" }));
    fireEvent.change(field("New email address"), { target: { value: "sam.next@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByRole("heading", { name: "Check your new email" })).toBeInTheDocument();
    signOutNow();

    await signInAs("other.guardian@example.com", rerender, "Other Guardian");
    nav.pathname = settingsHref("security");
    showProbe(rerender, <EmailSettings key="other" />);
    expect(await screen.findByRole("button", { name: "Change email" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Check your new email" })).toBeNull();
    expect(screen.queryByText(/sam\.next@example\.com/)).toBeNull();
    signOutNow();

    await signInAs(ADDRESS, rerender);
    showProbe(rerender, <EmailSettings key="sam-again" />);
    expect(await screen.findByRole("button", { name: "Change email" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Check your new email" })).toBeNull();
    expect(screen.getByText(ADDRESS).closest(".gd-set")).toHaveTextContent("Verified");
  });

  it("keeps each account's notification settings its own", async () => {
    preview("two-children");
    const { rerender } = renderPortal(
      <>
        <NotificationSettings />
        <LinksProbe />
      </>,
      settingsHref("notifications"),
    );
    fireEvent.click(await screen.findByRole("checkbox", { name: "New results" }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "New results" })).toHaveAttribute("aria-checked", "false"));
    signOutNow();

    await signInAs("other.guardian@example.com", rerender, "Other Guardian");
    showProbe(rerender, <NotificationSettings key="other" />);
    expect(await screen.findByRole("checkbox", { name: "New results" })).toHaveAttribute("aria-checked", "true");
    signOutNow();

    await signInAs(ADDRESS, rerender);
    showProbe(rerender, <NotificationSettings key="sam-again" />);
    expect(await screen.findByRole("checkbox", { name: "New results" })).toHaveAttribute("aria-checked", "false");
  });
});

/** A fresh tab with another scenario: the earlier render's portal is unmounted first. */
function cleanupStorage(scenario: GuardianScenario) {
  cleanup();
  window.sessionStorage.clear();
  preview(scenario);
}
