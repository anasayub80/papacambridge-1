import { AccountLayout } from "@/components/account/account-layout";
import { ACCOUNT_SECTIONS, activeAccountSection } from "@/components/account/account-nav";
import { OrderDetail } from "@/components/account/order-detail";
import { OrderHistory } from "@/components/account/orders";
import { PersonalDetails } from "@/components/account/personal-details";
import { PrivacySettings } from "@/components/account/privacy";
import { RECEIPT_DISCLAIMER, SampleReceipt } from "@/components/account/receipt";
import { SecuritySettings } from "@/components/account/security";
import { SettingsOverview } from "@/components/account/overview";
import { LearnerProPage } from "@/components/learner/account-pages";
import { LearnerShell } from "@/components/learner/learner-shell";
import { AppProviders } from "@/components/providers";
import { SAMPLE_AMOUNTS } from "@/data/commerce";
import { PREVIEW_STORAGE } from "@/data/legal";
import { SAMPLE_PASSES, type AccessStateId } from "@/data/pro-sessions";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import { changeDemoEmail, displayNameProblem, newEmailProblem, saveDisplayName, takenAddresses } from "@/lib/account/identity";
import { countLocalData, resetLocalData } from "@/lib/account/local-data";
import { filterChoices, filterOrders, NO_FILTERS, orderForPass, parseOrderFilters, sampleOrderHistory } from "@/lib/account/orders";
import { SAMPLE_OWNED_IDS, useOwnedIds } from "@/lib/account/owned-items";
import { DEMO_CODE, DEMO_EXPIRED_CODE, DEMO_WRONG_PASSWORD } from "@/lib/demo-auth";
import { DEMO_ACCOUNT_KEY, demoAccountStore, demoOwnedStore, SAMPLE_STUDENT } from "@/lib/demo-state";
import { noteRecords } from "@/lib/learning/records";
import { LEARNER_FIXTURES_KEY, LEARNER_PROFILES_KEY, SAMPLE_PROFILE } from "@/lib/learner-state";
import { mcqAttemptStore } from "@/lib/mcq/attempt-store";
import { DEMO_IDENTITIES_KEY, demoIdentitiesStore, ownerForEmail, resolveOwner, SAMPLE_OWNER, savedDisplayName } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { wishlistStore } from "@/lib/wishlist";
import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn/settings" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const NEW_STUDENT = { name: "New Student", email: "new.student@example.com", verified: true };
const SLOW = { timeout: 3000 };

function signIn(account: { name: string; email: string; verified: boolean } = SAMPLE_STUDENT) {
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(account));
  // A new student past the welcome steps (the sample student has a built-in profile).
  if (account.email !== SAMPLE_STUDENT.email) {
    window.sessionStorage.setItem(LEARNER_PROFILES_KEY, JSON.stringify([{ ...SAMPLE_PROFILE, email: account.email }]));
  }
}
function setFixtures(value: object) {
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify(value));
}
function renderPortal(page: ReactNode, pathname: string) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <LearnerShell>{page}</LearnerShell>
    </AppProviders>,
  );
}
/** Every value this tab and browser store, for "never stored" checks. */
function everythingStored(): string {
  const values: string[] = [];
  for (const storage of [window.sessionStorage, window.localStorage]) {
    for (let index = 0; index < storage.length; index += 1) values.push(`${storage.key(index)}=${storage.getItem(storage.key(index)!)}`);
  }
  return values.join("\n");
}

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  mcqAttemptStore.reset();
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.location.hash = "";
});

describe("demo identity (1B.10A)", () => {
  it("keeps the owner id through an email change, and a reused old address starts empty", () => {
    const account = { ...SAMPLE_STUDENT };
    expect(resolveOwner(account.email, [])).toBe(SAMPLE_OWNER);
    const id = changeDemoEmail(account, "renamed@example.com");
    expect(id).toBe(SAMPLE_OWNER);
    const identities = demoIdentitiesStore.read();
    expect(resolveOwner("renamed@example.com", identities)).toBe(SAMPLE_OWNER);
    // The old address now belongs to nobody: signing in with it gets a different, empty owner.
    const reused = resolveOwner(SAMPLE_STUDENT.email, identities);
    expect(reused).not.toBe(SAMPLE_OWNER);
    expect(reused).toMatch(/^acct:/);
    expect(demoAccountStore.read()?.email).toBe("renamed@example.com");
  });

  it("keeps a display name for the address and never changes the owner with it", () => {
    signIn(NEW_STUDENT);
    saveDisplayName(NEW_STUDENT, "  Ada   Lovelace ");
    expect(demoAccountStore.read()?.name).toBe("Ada Lovelace");
    expect(savedDisplayName(NEW_STUDENT.email)).toBe("Ada Lovelace");
    expect(resolveOwner(NEW_STUDENT.email, demoIdentitiesStore.read())).toBe(ownerForEmail(NEW_STUDENT.email));
  });

  it("validates names and example addresses", () => {
    expect(displayNameProblem("")).toMatch(/Enter a display name/);
    expect(displayNameProblem("x".repeat(61))).toMatch(/60 characters/);
    expect(displayNameProblem("me@example.com")).toMatch(/can.t be an email/);
    expect(displayNameProblem("<b>")).toMatch(/simple punctuation/);
    expect(displayNameProblem("Ada Lovelace")).toBeNull();
    const taken = takenAddresses(NEW_STUDENT.email);
    expect(newEmailProblem("someone@gmail.com", NEW_STUDENT.email, taken)).not.toBeNull();
    expect(newEmailProblem(NEW_STUDENT.email, NEW_STUDENT.email, taken)).toMatch(/already your email/);
    expect(newEmailProblem(SAMPLE_STUDENT.email, NEW_STUDENT.email, taken)).toMatch(/Another demo account/);
    expect(newEmailProblem("fresh@example.com", NEW_STUDENT.email, taken)).toBeNull();
  });

  it("lists the identity key in the storage notice", () => {
    expect(PREVIEW_STORAGE.some((entry) => entry.key === DEMO_IDENTITIES_KEY && entry.where === "Session storage")).toBe(true);
  });
});

describe("account navigation", () => {
  it("maps every account path to its section, orders including an order and its receipt", () => {
    expect(activeAccountSection("/learn/settings")).toBe("overview");
    expect(activeAccountSection("/learn/settings/security")).toBe("security");
    expect(activeAccountSection(routes.learnReceipt("so-1024"))).toBe("orders");
    expect(activeAccountSection("/learn/pro")).toBe("pro");
    expect(activeAccountSection("/learn/library")).toBeNull();
    expect(ACCOUNT_SECTIONS.map((section) => section.label)).toEqual([
      "Overview",
      "Personal details",
      "Security",
      "Study preferences",
      "Appearance",
      "Orders and receipts",
      "Student Plan",
      "Privacy and data",
    ]);
  });

  it("sends the 1B.1 settings anchors to their new sections", async () => {
    signIn();
    window.location.hash = "#set-appearance";
    renderPortal(<SettingsOverview />, "/learn/settings");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/learn/settings/appearance"));
  });

  it("shows one settings column with the current section marked", async () => {
    signIn();
    renderPortal(
      <AccountLayout>
        <SecuritySettings />
      </AccountLayout>,
      "/learn/settings/security",
    );
    const column = await screen.findByRole("navigation", { name: "Settings and account" });
    expect(within(column).getByRole("link", { name: "Security" })).toHaveAttribute("aria-current", "page");
    expect(within(column).getByRole("link", { name: "Orders and receipts" })).toHaveAttribute("href", "/learn/settings/orders");
    expect(document.querySelector(".acc__back")).toHaveAttribute("data-to-settings");
    expect(read("app/learn/account.css")).toMatch(/max-width: 720px\)\s*\{\s*\.acc__back\[data-to-settings\] \{ display: none; \}/);
  });
});

describe("personal details", () => {
  it("changes the display name with a success message", async () => {
    signIn();
    renderPortal(<PersonalDetails />, "/learn/settings/account");
    fireEvent.click(await screen.findByRole("button", { name: /Display name/ }));
    const field = await screen.findByRole("textbox", { name: "Display name" }, SLOW);
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter a display name.")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: "Sam Sample" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/Display name updated to .Sam Sample./, {}, SLOW)).toBeInTheDocument();
    expect(demoAccountStore.read()?.name).toBe("Sam Sample");
  });

  it("changes the email only after the demo code, and says nothing real changed", async () => {
    signIn(NEW_STUDENT);
    const owner = ownerForEmail(NEW_STUDENT.email);
    renderPortal(<PersonalDetails />, "/learn/settings/account");
    fireEvent.click(await screen.findByRole("button", { name: /^Email/ }));
    fireEvent.change(await screen.findByLabelText("New email", {}, SLOW), { target: { value: "moved@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    const code = await screen.findByLabelText("Verification code", {}, SLOW);
    expect(screen.getByText(/Verification pending/)).toBeInTheDocument();
    fireEvent.change(code, { target: { value: DEMO_EXPIRED_CODE } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(/This code has expired/, {}, SLOW)).toBeInTheDocument();
    expect(demoAccountStore.read()?.email).toBe(NEW_STUDENT.email);
    fireEvent.change(code, { target: { value: DEMO_CODE } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(/Email changed \(demo\)/, {}, SLOW)).toBeInTheDocument();
    expect(demoAccountStore.read()?.email).toBe("moved@example.com");
    expect(resolveOwner("moved@example.com", demoIdentitiesStore.read())).toBe(owner);
  });

  it("asks for no date of birth, school, address or upload", async () => {
    signIn();
    renderPortal(<PersonalDetails />, "/learn/settings/account");
    await screen.findByRole("heading", { level: 1, name: "Personal details" });
    expect(document.querySelector('input[type="file"], input[type="date"]')).toBeNull();
  });
});

describe("security", () => {
  it("walks through a password change and stores no password anywhere", async () => {
    signIn();
    renderPortal(<SecuritySettings />, "/learn/settings/security");
    fireEvent.click(await screen.findByRole("button", { name: /Password/ }));
    const current = await screen.findByLabelText("Current password", {}, SLOW);
    fireEvent.change(current, { target: { value: DEMO_WRONG_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/That password isn.t right/, {}, SLOW)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "Oldsecret11" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const next = await screen.findByLabelText("New password", {}, SLOW);
    fireEvent.change(next, { target: { value: "Fresh2026pass" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "Fresh2026pazz" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("The passwords don’t match.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "Fresh2026pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Password changed (demo).", {}, SLOW)).toBeInTheDocument();
    const stored = everythingStored();
    for (const typed of ["Oldsecret11", "Fresh2026pass", "Fresh2026pazz", DEMO_WRONG_PASSWORD]) expect(stored).not.toContain(typed);
  });

  it("invents no sessions, locations, addresses or events, and labels what isn't available", async () => {
    signIn();
    renderPortal(<SecuritySettings />, "/learn/settings/security");
    await screen.findByRole("heading", { level: 1, name: "Security" });
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|London|Karachi|Chrome on|Safari on|last active/i);
    expect(text).toMatch(/Sign out of all devices\s*Not available/);
    expect(text).toMatch(/No Google account is linked/);
    expect(text).toMatch(/no activity to show/);
  });
});

describe("orders (1B.10C)", () => {
  const history = (accessState: AccessStateId, samplePurchases = true) => sampleOrderHistory({ owner: SAMPLE_OWNER, samplePurchases, accessState });

  it("lists sample purchases only where My Library has them, and pass orders for the tab's passes", () => {
    expect(history("free", false)).toEqual([]);
    const active = history("active");
    expect(active.map((order) => order.id)).toContain("so-1046");
    expect(active.map((order) => order.id)).toContain("so-1015");
    expect(active.map((order) => order.id)).not.toContain("so-1039");
    expect(active.every((order, index) => index === 0 || active[index - 1]!.placedOn >= order.placedOn)).toBe(true);
    expect(orderForPass(active, SAMPLE_PASSES.active)?.id).toBe("so-1046");
    expect(history("free", false).length).toBe(0);
    expect(history("expired", false).map((order) => order.id)).toEqual(["so-1015"]);
  });

  it("keeps stored snapshots: a legacy record without amounts, and an amount that differs from today's", () => {
    const orders = history("free");
    const legacy = orders.find((order) => order.id === "so-1012")!;
    expect(legacy.amountsRecorded).toBe(false);
    expect(legacy.total).toBeNull();
    const snapshot = orders.find((order) => order.id === "so-1019")!;
    expect(snapshot.total).toBe(800);
    expect(snapshot.total).not.toBe(SAMPLE_AMOUNTS.pack);
    for (const order of ALL_SAMPLE_ORDERS) expect(order.status).toBe("completed");
    const pass = history("active").find((order) => order.id === "so-1046")!;
    // A past pass keeps the sample amount it was recorded with (the cart no longer prices Pro, D1).
    expect(pass.total).toBe(1500);
  });

  it("searches and filters by reference, type, year and access, offering only values that exist", () => {
    const orders = history("active");
    expect(filterOrders(orders, { ...NO_FILTERS, q: "smpl-1024" }).map((order) => order.id)).toEqual(["so-1024"]);
    expect(filterOrders(orders, { ...NO_FILTERS, type: "pro" }).every((order) => order.kinds.includes("pro"))).toBe(true);
    expect(filterOrders(orders, { ...NO_FILTERS, year: "2025" }).map((order) => order.id)).toEqual(["so-1012"]);
    const choices = filterChoices(orders);
    expect(choices.types).toEqual(["product", "course", "pro"]);
    expect(choices.statuses.every((status) => orders.some((order) => order.access === status))).toBe(true);
    expect(parseOrderFilters(new URLSearchParams("type=refund&status=pending&year=20x6&q=abc"))).toEqual({ ...NO_FILTERS, q: "abc" });
  });

  it("renders the list from the address bar's filters, with details links", async () => {
    signIn();
    setFixtures({ access: "active" });
    nav.search = new URLSearchParams("type=pro");
    renderPortal(<OrderHistory />, "/learn/settings/orders");
    const list = await screen.findByRole("list", { name: "Orders" });
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/learn/settings/orders/so-1046", "/learn/settings/orders/so-1015"]);
    expect(screen.getByRole("status")).toHaveTextContent(/2 orders of \d+/);
  });

  it("tags each order row with its access only, since every sample order is completed (1B.11G)", async () => {
    signIn();
    setFixtures({ access: "active" });
    renderPortal(<OrderHistory />, "/learn/settings/orders");
    const list = await screen.findByRole("list", { name: "Orders" });
    const rows = within(list).getAllByRole("link");
    expect(rows.length).toBeGreaterThan(1);
    expect(within(list).queryByText("Completed")).toBeNull();
    for (const row of rows) expect(row.querySelectorAll(".ord-row__tags .tag")).toHaveLength(1);
    renderPortal(<OrderDetail orderId="so-1046" />, "/learn/settings/orders/so-1046");
    // The order itself still states its status.
    expect((await screen.findAllByText(/Completed/)).length).toBeGreaterThan(0);
  });

  it("shows no orders for a new account, and keeps the last demo checkout apart", async () => {
    signIn(NEW_STUDENT);
    window.sessionStorage.setItem(
      "pc_demo_order_v1",
      JSON.stringify({ ref: "DEMO-ABC-1234", items: [{ id: "x", kind: "course", title: "Sample course", boardCode: "CAIE", category: "Course" }], total: 2500, date: "2026-12-08" }),
    );
    renderPortal(<OrderHistory />, "/learn/settings/orders");
    expect(await screen.findByText("No orders yet")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Orders" })).toBeNull();
    expect(screen.getByRole("heading", { name: /Your last demo checkout/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DEMO-ABC-1234/ })).toHaveAttribute("href", "/checkout/confirmation");
  });

  it("shows an order's items, snapshot totals and receipt, and refuses another account's order", async () => {
    signIn();
    renderPortal(<OrderDetail orderId="so-1019" />, "/learn/settings/orders/so-1019");
    expect(await screen.findByRole("heading", { level: 1, name: "Order SMPL-1019" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Sample receipt|SMPL-R-1019/ })[0]).toHaveAttribute("href", "/learn/settings/orders/so-1019/receipt");
    expect(document.body.textContent).toMatch(/Sample prices in US dollars, as recorded when the order was placed: today.s sample prices can differ/);
    expect(document.body.textContent).not.toMatch(/XTS/);
    expect(document.body.textContent).toMatch(/Discounts\s*None/);
  });

  it("says when an order isn't this account's", async () => {
    signIn(NEW_STUDENT);
    renderPortal(<OrderDetail orderId="so-1024" />, "/learn/settings/orders/so-1024");
    expect(await screen.findByText("This order isn’t in your account")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Order" })).toBeInTheDocument();
  });

  it("goes back from an order to the list, and from a receipt only to its order", async () => {
    signIn();
    const { unmount } = renderPortal(
      <AccountLayout>
        <OrderDetail orderId="so-1024" />
      </AccountLayout>,
      "/learn/settings/orders/so-1024",
    );
    const column = await screen.findByRole("navigation", { name: "Settings and account" });
    expect(within(column).getByRole("link", { name: "Orders and receipts" })).toHaveAttribute("aria-current", "location");
    const back = screen.getAllByRole("link", { name: "Orders and receipts" }).filter((link) => !column.contains(link));
    const toList = back.find((link) => link.classList.contains("acc__back"));
    expect(toList).toBeDefined();
    // Only a link back to Settings repeats the phone top bar's, so only that one is marked to hide there (1B.11H).
    expect(toList).not.toHaveAttribute("data-to-settings");
    unmount();

    renderPortal(
      <AccountLayout>
        <SampleReceipt orderId="so-1024" />
      </AccountLayout>,
      "/learn/settings/orders/so-1024/receipt",
    );
    await screen.findByRole("heading", { level: 1, name: "Sample receipt" });
    expect(document.querySelector(".acc__back")).toBeNull();
    expect(screen.getByRole("link", { name: /^Order SMPL-/ })).toHaveAttribute("href", "/learn/settings/orders/so-1024");
  });
});

describe("sample receipts (1B.10D)", () => {
  it("says it is not proof of payment and shows no seller, tax or payment details", async () => {
    signIn();
    renderPortal(<SampleReceipt orderId="so-1024" />, "/learn/settings/orders/so-1024/receipt");
    expect(await screen.findByRole("heading", { level: 1, name: "Sample receipt" })).toBeInTheDocument();
    expect(RECEIPT_DISCLAIMER).toBe("Sample receipt — not proof of payment.");
    expect(screen.getAllByText(RECEIPT_DISCLAIMER).length).toBeGreaterThanOrEqual(2);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/SMPL-R-1024/);
    expect(text).toMatch(/Total \(USD\)/);
    expect(text).toMatch(/Amounts are sample prices in US dollars/);
    expect(text).not.toMatch(/XTS|reserved for testing/);
    expect(text).not.toMatch(/\bVAT\b|Tax (number|ID):|\bVisa\b|Mastercard|card ending|IBAN|registered office/);
    expect(screen.getByRole("button", { name: "Print sample receipt" })).toBeInTheDocument();
  });

  it("prints with the browser and shows no total for a legacy record", async () => {
    signIn();
    const print = vi.fn();
    vi.stubGlobal("print", print);
    renderPortal(<SampleReceipt orderId="so-1012" />, "/learn/settings/orders/so-1012/receipt");
    expect(await screen.findByText(/No amounts were recorded for this sample order/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Print sample receipt" }));
    expect(print).toHaveBeenCalledTimes(1);
  });
});

describe("Pro management (1B.10E)", () => {
  it("links the pass to its sample order and lists the previous pass", async () => {
    signIn();
    setFixtures({ access: "active" });
    renderPortal(<LearnerProPage />, "/learn/pro");
    expect(await screen.findByRole("heading", { level: 1, name: "Student Plan" })).toBeInTheDocument();
    expect(screen.getAllByRole("link").some((link) => link.getAttribute("href") === "/learn/settings/orders/so-1046")).toBe(true);
    expect(screen.getByRole("heading", { name: /^Previous passes/ })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/One-time exam-session pass/);
    expect(document.body.textContent).not.toMatch(/renews on|auto-renew is on|next billing|cancel subscription/i);
  });

  it("states the session and exact last day once, at the top, with secondary details folded away (1B.11G)", async () => {
    signIn();
    setFixtures({ access: "active" });
    renderPortal(<LearnerProPage />, "/learn/pro");
    const hero = await screen.findByRole("region", { name: /^Your Student Plan is active until \d{1,2} \w+ \d{4}$/ });
    expect(within(hero).getByText("Access until")).toBeInTheDocument();
    expect(within(hero).getByText("Access left")).toBeInTheDocument();
    // The details below don't repeat the status, last day or days left.
    const details = screen.getByRole("region", { name: /^Pass details/ });
    expect(within(details).queryByText(/^(Status|Access until|Access left)$/)).toBeNull();
    expect(within(details).getByText("Session package")).toBeInTheDocument();
    expect(within(details).getByText("One-time exam-session pass")).toBeInTheDocument();
    expect(screen.getAllByText("Access until")).toHaveLength(1);
    // What stays after a pass is one click away, closed by default. Sessions are no longer offered,
    // so no session list is left to fold away (Batch 4B, D1b).
    const summary = screen.getByText(/^What happens when a pass ends$/);
    expect(summary.tagName).toBe("SUMMARY");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    expect(screen.queryByText(/Sessions not on sale/)).toBeNull();
    expect(within(hero).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(screen.getByRole("heading", { name: "What the sample pass includes" })).toBeInTheDocument();
  });
});

describe("privacy and data (1B.10F)", () => {
  it("resets only this account's records, through the stores, never clearing storage", () => {
    const mine = SAMPLE_OWNER;
    const other = ownerForEmail(NEW_STUDENT.email);
    const note = (owner: string, id: string) => ({ owner, id, updatedAt: Date.now(), version: "1", subjectKey: "caie/igcse/physics-0625", topicId: "t", title: "T", href: "/learn", sections: 3, read: [], complete: false, last: null });
    window.sessionStorage.setItem("pc_note_progress_v1", JSON.stringify({ v: 1, items: [note(mine, "a"), note(other, "b"), note(`${mine}~sample`, "c")] }));
    const saved = { board: "caie", boardCode: "CAIE", context: "IGCSE · Physics 0625", href: "/learn" };
    wishlistStore.write([
      { ...saved, id: "pack-1", kind: "product", title: "Pack", category: "Topical Past Papers" },
      { ...saved, id: "note-1", kind: "note", owner: mine, itemId: "n1", subjectKey: "caie/igcse/physics-0625", topicId: "t", title: "N", category: "Revision note" },
    ]);
    const before = countLocalData(mine);
    const clear = vi.spyOn(Storage.prototype, "clear");
    const result = resetLocalData(mine);
    expect(clear).not.toHaveBeenCalled();
    clear.mockRestore();
    const removed = before.reduce((sum, item) => sum + item.count, 0);
    expect(result.removed).toBe(removed);
    expect(noteRecords.store.read().map((item) => item.owner)).toEqual([other]);
    expect(countLocalData(mine).every((item) => item.count === 0)).toBe(true);
    expect(countLocalData(other).find((item) => item.id === "notes")?.count).toBe(1);
    expect(wishlistStore.read().map((item) => item.id)).toEqual(["pack-1"]);
    expect(before.find((item) => item.id === "notes")?.count).toBe(2);
    expect(before.find((item) => item.id === "saved")?.count).toBe(1);
  });

  it("confirms with the list of what goes and what stays", async () => {
    signIn();
    renderPortal(<PrivacySettings />, "/learn/settings/privacy");
    fireEvent.click(await screen.findByRole("button", { name: "Reset…" }));
    expect(await screen.findByRole("dialog", {}, SLOW)).toHaveTextContent(/Stays: your demo account/);
    expect(document.body.textContent).toMatch(/Download a copy of your data\s*Not available/);
    expect(document.body.textContent).toMatch(/Delete your account\s*Not available/);
  });
});

describe("commerce reconciliation", () => {
  it("treats My Library's sample purchases as already owned in the cart, only for that library", () => {
    signIn();
    const { result, rerender } = renderHook(() => useOwnedIds());
    expect(result.current).toEqual(expect.arrayContaining([...SAMPLE_OWNED_IDS]));
    act(() => demoAccountStore.write(NEW_STUDENT));
    rerender();
    expect(result.current).toEqual([]);
    act(() => demoOwnedStore.write(["scenario-item"]));
    rerender();
    expect(result.current).toEqual(["scenario-item"]);
  });

  it("drops the stale 'not built yet' and MCQ wording", () => {
    expect(read("components/checkout/demo-confirmation.tsx")).not.toMatch(/not built yet|Later phase/);
    expect(read("components/checkout/checkout-flow.tsx")).not.toMatch(/not built yet/);
    expect(read("components/learner/parts.tsx")).not.toMatch(/MCQ solver will be too/);
  });
});
