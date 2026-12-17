import {
  accountKey,
  accountLinks,
  checkSignInCode,
  ensureAccount,
  findAccount,
  invitationChild,
  invitationStatus,
  moveAccountKey,
  sampleAccountKeys,
  signInCodeProblem,
} from "@/components/parent/accounts";
import { CheckoutFlow, DEMO_PROCESSING_MS } from "@/components/checkout/checkout-flow";
import { DemoConfirmation } from "@/components/checkout/demo-confirmation";
import { InvitationEmail, InvitationPage } from "@/components/parent/invitation";
import { invitationHref, isOpenWhileSignedOut, parentLocation, SIGN_IN_HREF } from "@/components/parent/nav-config";
import { PARENT_PREVIEW_KEY, useParentUi, type GuardianScenario } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { GuardianSignIn } from "@/components/parent/sign-in";
import { AppProviders } from "@/components/providers";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import {
  GUARDIAN_INVITES_KEY,
  guardianInviteStore,
  invitationEmailPath,
  invitationLinkId,
  invitationsAfter,
  invitationToken,
  placedInvitation,
  type CheckoutInvitation,
  type PurchaseResult,
} from "@/lib/guardian-invitation";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref } from "@/lib/plan-checkout";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Guardian sign-in and invitations (Phase 1D.3B, owner decisions of 16 Dec 2026): sign-in by an
 * emailed one-time code with no password, one account per verified address, and an invitation from a
 * student's Student Plan checkout made only after a successful payment, once per purchase. The
 * address alone shows nothing about the student. Synthetic data only; nothing is sent or saved.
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

const [, , MAYA] = SAMPLE_FAMILY.children as unknown as [
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
];
const NEW_PARENT = "iv-4f9c2a7e1b";
const OWN_ACCOUNT = "iv-8d31b6c05e";
const EXPIRED = "iv-1a7e5d9c33";
const USED = "iv-6b2f80c4d9";
const SAM = SAMPLE_FAMILY.guardian.address;

function preview(scenario: GuardianScenario) {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections: "ready" }));
}

/** Shows who is signed in and their children, as the shell's state holds them. */
function Who() {
  const { view } = useParentUi();
  return (
    <output data-testid="who">
      {view.status === "signed-in" ? `${view.guardian?.name} <${view.guardian?.address}>: ${view.linked.map((child) => child.name).join(", ")}` : view.status}
    </output>
  );
}

function renderPortal(pathname: string, page: ReactNode) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <ParentShell>
        {page}
        <Who />
      </ParentShell>
    </AppProviders>,
  );
}

async function enterCode(code: string) {
  const field = await screen.findByLabelText("6-digit code");
  fireEvent.change(field, { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

const paid = (overrides: Partial<PurchaseResult> = {}): PurchaseResult => ({
  paid: true,
  ref: "DEMO-1",
  address: "p.sample@example.com",
  day: "2026-12-08",
  student: "Sample Student",
  boardCode: "CAIE",
  levelName: "IGCSE",
  ...overrides,
});

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the checkout invitation rule (G25)", () => {
  it("makes one invitation only after a successful payment with an address", () => {
    expect(invitationsAfter([], paid({ paid: false }))).toEqual([]);
    expect(invitationsAfter([], paid({ address: "  " }))).toEqual([]);
    const once = invitationsAfter([], paid());
    expect(once).toHaveLength(1);
    expect(once[0]).toMatchObject({ token: invitationToken("DEMO-1", "p.sample@example.com", "Sample Student"), address: "p.sample@example.com", ref: "DEMO-1" });
  });

  it("never makes a second one for the same purchase, or for the same address and student", () => {
    const once = invitationsAfter([], paid());
    expect(invitationsAfter(once, paid())).toBe(once);
    expect(invitationsAfter(once, paid({ ref: "DEMO-2", address: "P.Sample@Example.com" }))).toBe(once);
    expect(invitationsAfter(once, paid({ ref: "DEMO-2", address: "q.sample@example.com" }))).toHaveLength(2);
  });

  it("makes another order of the same plan choice its own invitation, with its own token (1D.7, PQA-003)", () => {
    const once = invitationsAfter([], paid());
    const twice = invitationsAfter(once, paid({ address: "q.sample@example.com" }));
    expect(twice.map((item) => [item.ref, item.address])).toEqual([
      ["DEMO-1", "p.sample@example.com"],
      ["DEMO-1", "q.sample@example.com"],
    ]);
    expect(twice[1]!.token).not.toBe(twice[0]!.token);
    // A confirmation shows only the invitation its own order made, and none for another reference.
    expect(placedInvitation(twice, { ref: "DEMO-1", token: twice[1]!.token }, "DEMO-1")).toBe(twice[1]);
    expect(placedInvitation(twice, { ref: "DEMO-1", token: twice[1]!.token }, "DEMO-2")).toBeNull();
    expect(placedInvitation(twice, null, "DEMO-1")).toBeNull();
  });

  it("still reads the list a tab kept before each order had its own invitation, with no order to show", () => {
    const [made] = invitationsAfter([], paid());
    window.sessionStorage.setItem(GUARDIAN_INVITES_KEY, JSON.stringify([made]));
    expect(guardianInviteStore().read()).toEqual({ invitations: [made], placed: null });
  });

  it("links the checkout's preview to the portal's own invitation address", () => {
    const token = invitationToken("DEMO-1", "p.sample@example.com", "Sample Student");
    expect(invitationToken("DEMO-1", " P.Sample@Example.com ", "Sample Student")).toBe(token);
    expect(invitationToken("DEMO-2", "p.sample@example.com", "Sample Student")).not.toBe(token);
    expect(invitationToken("DEMO-1", "q.sample@example.com", "Sample Student")).not.toBe(token);
    expect(invitationEmailPath(token)).toBe(invitationHref(token, true));
    expect(parentLocation(invitationHref(token))).toEqual({ kind: "invitation", token, email: false });
  });
});

describe("the plan checkout's parent or guardian field", () => {
  function planCheckout() {
    // The Plus plan for one subject, with the Predicted Papers variant and the other products it includes set up
    // (fixture catalogue), priced by the checkout page's own resolver.
    const params = new URLSearchParams({
      board: "caie",
      level: "igcse",
      plan: "plus",
      subject: "mathematics-0580",
      variants: "+caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v1-pkg-basic",
      includes: "caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1,caie-igcse-mathematics-0580-topical-papers~0580-top-y3-p1-v1",
    });
    const result = planCheckoutFromParams({ get: (key) => params.get(key) }, planAddonOffer);
    if (!result.ok) throw new Error(result.reason);
    const { snapshot, selection } = result;
    const here = planCheckoutHref({ board: snapshot.board, level: snapshot.level, plan: snapshot.planId, selection });
    return { snapshot, changeHref: "/pricing", here };
  }

  function stored(): readonly CheckoutInvitation[] {
    return guardianInviteStore().read().invitations;
  }
  const placed = () => guardianInviteStore().read().placed;

  it("is optional, and refuses a malformed, real or own address", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    render(
      <AppProviders>
        <CheckoutFlow plan={planCheckout()} />
      </AppProviders>,
    );
    // Empty is fine: the field is marked optional (placing an order without it is tested below).
    const field = await screen.findByLabelText(/Parent or guardian email/);
    expect(screen.getByText("(optional)", { selector: "label[for='co-guardian'] *" })).toBeInTheDocument();
    for (const [value, message] of [
      ["not an email", "Enter an email address in the format name@example.com."],
      ["parent@gmail.com", "This demo only accepts example addresses, such as parent@example.com. Please don't use a real email."],
      ["Student@Example.com", "Enter your parent’s or guardian’s address, not your own."],
    ] as const) {
      fireEvent.change(field, { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
      expect(await screen.findByRole("alert", { name: /Check 1 field/ })).toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(expect.stringContaining(message));
    }
    expect(stored()).toEqual([]);
  });

  it("invites no one when the payment fails, and exactly once when it succeeds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    render(
      <AppProviders>
        <CheckoutFlow plan={planCheckout()} />
      </AppProviders>,
    );
    fireEvent.change(screen.getByLabelText(/Parent or guardian email/), { target: { value: "p.sample@example.com" } });
    expect(screen.getByText(/p\.sample@example\.com is invited to the Parent \/ Guardian portal/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment fails/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(screen.getByText(/didn.t go through/)).toBeInTheDocument();
    expect(window.sessionStorage.getItem(GUARDIAN_INVITES_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/checkout/confirmation");
    vi.useRealTimers();
    await waitFor(() => expect(stored()).toHaveLength(1));
    expect(stored()[0]).toMatchObject({ address: "p.sample@example.com", student: SAMPLE_STUDENT.name });

    // The confirmation says so, with a preview of the email.
    render(
      <AppProviders>
        <DemoConfirmation />
      </AppProviders>,
    );
    expect(await screen.findByText("Your parent or guardian is invited")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Preview the invitation email/ })).toHaveAttribute("href", invitationEmailPath(stored()[0]!.token));
  });

  /** Places one demo order of the same plan choice, with this guardian address (or none). */
  async function placeOrder(address: string) {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const checkout = render(
      <AppProviders>
        <CheckoutFlow plan={planCheckout()} />
      </AppProviders>,
    );
    fireEvent.change(screen.getByLabelText(/Parent or guardian email/), { target: { value: address } });
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    vi.useRealTimers();
    checkout.unmount();
  }

  function confirmation() {
    return render(
      <AppProviders>
        <DemoConfirmation />
      </AppProviders>,
    );
  }

  it("gives each order of the same plan choice its own invitation, and each confirmation its own address (1D.7, PQA-003)", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    await placeOrder("first.guardian@example.com");
    await waitFor(() => expect(stored()).toHaveLength(1));
    const first = confirmation();
    expect(await screen.findByText(/We.d email first\.guardian@example\.com an invitation/)).toBeInTheDocument();
    first.unmount();

    await placeOrder("second.guardian@example.com");
    await waitFor(() => expect(stored()).toHaveLength(2));
    const [one, two] = stored();
    // The same plan choice: one reference, two purchases, two invitations.
    expect(two!.ref).toBe(one!.ref);
    expect(two!.token).not.toBe(one!.token);
    const second = confirmation();
    expect(await screen.findByText(/We.d email second\.guardian@example\.com an invitation/)).toBeInTheDocument();
    expect(screen.queryByText(/first\.guardian@example\.com/)).toBeNull();
    expect(screen.getByRole("link", { name: /Preview the invitation email/ })).toHaveAttribute("href", invitationEmailPath(two!.token));
    second.unmount();

    // A reload of the confirmation (both stores read again from this tab) still shows its own order's.
    expect(placed()).toEqual({ ref: two!.ref, token: two!.token });
    confirmation();
    expect(await screen.findByText(/We.d email second\.guardian@example\.com an invitation/)).toBeInTheDocument();
  });

  it("shows no invitation for an order without an address, even after one of the same plan choice that had one", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    await placeOrder("first.guardian@example.com");
    await waitFor(() => expect(placed()).not.toBeNull());
    await placeOrder("");
    await waitFor(() => expect(placed()).toBeNull());
    expect(stored()).toHaveLength(1);
    confirmation();
    expect(await screen.findByText(/No plan is activated/)).toBeInTheDocument();
    expect(screen.queryByText("Your parent or guardian is invited")).toBeNull();
  });

  it("gives the same student's later order to the same address the invitation it already has", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    await placeOrder("first.guardian@example.com");
    await waitFor(() => expect(stored()).toHaveLength(1));
    await placeOrder("First.Guardian@Example.com");
    await waitFor(() => expect(placed()).toEqual({ ref: stored()[0]!.ref, token: stored()[0]!.token }));
    expect(stored()).toHaveLength(1);
  });
});

describe("guardian accounts", () => {
  it("reuses the account a verified address already has, whatever its case", () => {
    const accounts = [SAMPLE_FAMILY.guardian];
    expect(findAccount(accounts, " Sam.Morgan@Example.com ")).toBe(SAMPLE_FAMILY.guardian);
    const reused = ensureAccount(accounts, "SAM.MORGAN@example.com", "Someone Else");
    expect(reused.created).toBe(false);
    expect(reused.accounts).toBe(accounts);
    const made = ensureAccount(accounts, "p.sample@example.com", "Pat Sample");
    expect(made).toMatchObject({ created: true, account: { name: "Pat Sample", initials: "PS", address: "p.sample@example.com" } });
    expect(ensureAccount(made.accounts, "p.sample@example.com", "Pat Again").created).toBe(false);
  });

  it("starts a new account with no children, and the sample guardian with theirs", () => {
    expect(accountLinks(SAMPLE_FAMILY, "ga-2").linked).toEqual([]);
    expect(accountLinks(SAMPLE_FAMILY, SAMPLE_FAMILY.guardian.address).linked.map((child) => child.name)).toEqual(["Aisha", "Leo"]);
  });

  it("gives every new account a key no account has had, which moves with the account's email (1D.7, PQA-001)", () => {
    const sample = sampleAccountKeys(SAMPLE_FAMILY);
    expect(accountKey(sample, " Sam.Morgan@Example.com ")).toEqual({ key: SAM, keys: sample });
    // The sample guardian moves to a new address: the old one leads to no account.
    const moved = moveAccountKey(sample, SAM, "sam.new@example.com");
    expect(moved).toEqual({ "sam.new@example.com": SAM });
    // A new account at the address given up gets its own key, and keeps it at every later sign-in.
    const fresh = accountKey(moved, SAM);
    expect(fresh.key).not.toBe(SAM);
    expect(accountLinks(SAMPLE_FAMILY, fresh.key).linked).toEqual([]);
    expect(accountKey(fresh.keys, SAM)).toEqual({ key: fresh.key, keys: fresh.keys });
    // And another new account never gets a key an account had.
    const other = accountKey(fresh.keys, "p.sample@example.com");
    expect(new Set(Object.values(other.keys)).size).toBe(3);
  });

  it("checks sample codes: one works, one has expired, the rest are wrong", () => {
    expect(signInCodeProblem("")).toMatch(/Enter the 6-digit code/);
    expect(signInCodeProblem("12a")).toBe("The code has 6 digits.");
    expect(checkSignInCode("123 456", SAMPLE_FAMILY)).toBe("ok");
    expect(checkSignInCode("111111", SAMPLE_FAMILY)).toBe("expired");
    expect(checkSignInCode("654321", SAMPLE_FAMILY)).toBe("wrong");
  });

  it("answers each invitation token, and reads unknown and malformed ones alike", () => {
    expect(invitationStatus(SAMPLE_FAMILY, NEW_PARENT, {}).status).toBe("open");
    expect(invitationStatus(SAMPLE_FAMILY, EXPIRED, {}).status).toBe("expired");
    expect(invitationStatus(SAMPLE_FAMILY, USED, {}).status).toBe("used");
    expect(invitationStatus(SAMPLE_FAMILY, NEW_PARENT, { [NEW_PARENT]: "declined" }).status).toBe("declined");
    expect(invitationStatus(SAMPLE_FAMILY, "iv-nope", {})).toEqual({ status: "unknown", invitation: null });
    expect(invitationStatus(SAMPLE_FAMILY, "%E0%A4%A", {})).toEqual({ status: "unknown", invitation: null });
  });

  it("turns a checkout invitation into a new child with no record, by first name", () => {
    const [made] = invitationsAfter([], paid());
    const found = invitationStatus(SAMPLE_FAMILY, made!.token, {}, [made!]);
    expect(found.status).toBe("open");
    const child = invitationChild(SAMPLE_FAMILY, found.invitation!, [made!]);
    expect(child).toMatchObject({ id: invitationLinkId(made!.token), name: "Sample", board: "CAIE", level: "IGCSE", subjects: [] });
    expect(SAMPLE_FAMILY.records[child!.id]).toBeUndefined();
  });
});

describe("routes open while signed out", () => {
  it("lets sign-in and invitations through, and nothing else", () => {
    expect(isOpenWhileSignedOut(parentLocation(SIGN_IN_HREF))).toBe(true);
    expect(isOpenWhileSignedOut(parentLocation(invitationHref(NEW_PARENT)))).toBe(true);
    expect(isOpenWhileSignedOut(parentLocation(invitationHref(NEW_PARENT, true)))).toBe(true);
    expect(isOpenWhileSignedOut(parentLocation("/parent"))).toBe(false);
    expect(isOpenWhileSignedOut(parentLocation("/parent/children"))).toBe(false);
    expect(isOpenWhileSignedOut(parentLocation("/parent/invitation/a/b/c"))).toBe(false);
  });
});

describe("sign-in (S2)", () => {
  it("signs in to the existing account after the code, with no password anywhere", async () => {
    preview("signed-out");
    const { container } = renderPortal(SIGN_IN_HREF, <GuardianSignIn />);
    expect(container.querySelector("input[type=password]")).toBeNull();
    fireEvent.change(await screen.findByLabelText("Email address"), { target: { value: "Sam.Morgan@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Check your email" })).toBeInTheDocument();
    await enterCode("123456");
    await waitFor(() => expect(screen.getByTestId("who")).toHaveTextContent(`Sam Morgan <${SAM}>: Aisha, Leo`));
    expect(nav.push).toHaveBeenCalledWith("/parent");
  });

  it("answers an unknown address exactly as a known one, then makes one account after the code", async () => {
    preview("signed-out");
    renderPortal(SIGN_IN_HREF, <GuardianSignIn />);
    fireEvent.change(await screen.findByLabelText("Email address"), { target: { value: "new.parent@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText("If new.parent@example.com can sign in to PapaCambridge as a parent or guardian, we’ve sent it a 6-digit code.")).toBeInTheDocument();
    await enterCode("123456");
    expect(await screen.findByRole("heading", { level: 1, name: "Create your account" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Pat Sample" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(screen.getByTestId("who")).toHaveTextContent("Pat Sample <new.parent@example.com>:"));
    expect(screen.getByTestId("who").textContent).toMatch(/:\s*$/);
  });

  it("explains wrong and expired codes, and stops after too many tries", async () => {
    preview("signed-out");
    renderPortal(SIGN_IN_HREF, <GuardianSignIn />);
    fireEvent.change(await screen.findByLabelText("Email address"), { target: { value: SAM } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await enterCode("12");
    expect(screen.getByLabelText("6-digit code")).toHaveAttribute("aria-invalid", "true");
    await enterCode("111111");
    expect(await screen.findByText("That code has expired.")).toBeInTheDocument();
    for (let attempt = 0; attempt < 4; attempt += 1) await enterCode("654321");
    expect(await screen.findByText("Too many tries.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send a new code" })).toBeDisabled();
    expect(screen.getByTestId("who")).toHaveTextContent("signed-out");
  });
});

describe("invitations (S3)", () => {
  it("previews the email without naming the student", async () => {
    preview("signed-out");
    renderPortal(invitationHref(NEW_PARENT, true), <InvitationEmail token={NEW_PARENT} />);
    expect(await screen.findByText("p.sample@example.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the invitation" })).toHaveAttribute("href", invitationHref(NEW_PARENT));
    expect(document.body.textContent).not.toContain(MAYA.name);
    expect(document.body.textContent).not.toContain(MAYA.board);
  });

  it("shows nothing about the student before the code, then makes one account and one link", async () => {
    preview("signed-out");
    renderPortal(invitationHref(NEW_PARENT), <InvitationPage token={NEW_PARENT} />);
    expect(await screen.findByRole("heading", { level: 1, name: "You’ve been invited" })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(MAYA.name);
    fireEvent.click(screen.getByRole("button", { name: "Send me a code" }));
    await enterCode("123456");
    expect(await screen.findByRole("heading", { level: 1, name: `${MAYA.name} invited you` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByText(`Confirm you’re ${MAYA.name}’s parent or guardian to accept.`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Pat Sample" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /I’m Maya’s parent or guardian/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("heading", { level: 1, name: `You’re linked to ${MAYA.name}` })).toBeInTheDocument();
    expect(screen.getByTestId("who")).toHaveTextContent(`Pat Sample <p.sample@example.com>: ${MAYA.name}`);
  });

  it("adds the child to the existing account instead of making a second one", async () => {
    preview("signed-out");
    renderPortal(invitationHref(OWN_ACCOUNT), <InvitationPage token={OWN_ACCOUNT} />);
    fireEvent.click(await screen.findByRole("button", { name: "Send me a code" }));
    await enterCode("123456");
    expect(await screen.findByText(/You already have an account/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Your name")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /parent or guardian/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(screen.getByTestId("who")).toHaveTextContent(`Sam Morgan <${SAM}>: Aisha, Leo, ${MAYA.name}`));
  });

  it.each([
    [EXPIRED, "This invitation has expired"],
    [USED, "This invitation has already been used"],
    ["iv-0000000000", "This invitation link doesn’t work"],
  ])("closes %s without saying whose it was", async (token, title) => {
    preview("signed-out");
    renderPortal(invitationHref(token), <InvitationPage token={token} />);
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    for (const child of SAMPLE_FAMILY.children) expect(document.body.textContent).not.toContain(child.name);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", SIGN_IN_HREF);
  });

  it("declines with a confirmation, and nothing is shared", async () => {
    preview("signed-out");
    renderPortal(invitationHref(NEW_PARENT), <InvitationPage token={NEW_PARENT} />);
    fireEvent.click(await screen.findByRole("button", { name: "This isn’t for me" }));
    const dialog = await screen.findByRole("alertdialog");
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep it" })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole("button", { name: "Decline" }));
    expect(await screen.findByRole("heading", { level: 1, name: "You declined this invitation" })).toBeInTheDocument();
    expect(screen.getByTestId("who")).toHaveTextContent("signed-out");
  });

  it("is a no-index page that passes no referrer (route metadata)", async () => {
    const route = await import("@/app/parent/invitation/[token]/page");
    expect(route.generateMetadata()).toMatchObject({ robots: { index: false, follow: false }, referrer: "no-referrer" });
  });
});
