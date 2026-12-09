import AboutPage from "@/app/(info)/about/page";
import HelpPage from "@/app/(info)/help/page";
import LegalPage, { generateStaticParams } from "@/app/(info)/legal/[doc]/page";
import { AUTH_PENDING_MS } from "@/components/auth/auth-ui";
import { DEMO_RESET_TOKEN, ForgotPasswordForm, ResetPasswordForm, VerifyEmailPanel } from "@/components/auth/recovery-forms";
import { DEMO_WRONG_EMAIL, SignInForm } from "@/components/auth/sign-in-form";
import { passwordRules, SignUpForm } from "@/components/auth/sign-up-form";
import { AppProviders } from "@/components/providers";
import { notFoundCopy } from "@/components/states/not-found-copy";
import { ContactForm } from "@/components/support/contact-form";
import { SaveButton } from "@/components/wishlist/save-button";
import { groupByBoard, WishlistContents } from "@/components/wishlist/wishlist-page";
import { HELP_CATEGORIES } from "@/data/help";
import { LEGAL_DOCS, PREVIEW_STORAGE } from "@/data/legal";
import { DEMO_ACCOUNT_KEY } from "@/lib/demo-state";
import { nextLabel, safeNextPath } from "@/lib/next-path";
import { routes } from "@/lib/routes";
import { WISHLIST_STORAGE_KEY, type SavedItem } from "@/lib/wishlist";
import { selectedOption } from "@/test/select-helpers";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), search: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
/** Real support channels, money or numbers must not appear in help, contact, about or policy copy. */
const INVENTED = /[$£€₹]|\b(USD|GBP|EUR|PKR)\b|@(?!example\.)[a-z0-9-]+\.[a-z]{2,}|\+?\d[\d ()-]{7,}\d|\b24\/7\b|within \d+ (hours?|days?)|guarantee/i;

function renderUi(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  nav.search = new URLSearchParams();
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function finishPending() {
  await act(async () => {
    vi.advanceTimersByTime(AUTH_PENDING_MS);
  });
}

describe("return path", () => {
  it("accepts only paths on this site that are not account screens", () => {
    expect(safeNextPath("/checkout")).toBe("/checkout");
    expect(safeNextPath("/products/a?x=1#options")).toBe("/products/a?x=1#options");
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil", "javascript:alert(1)", "/sign-in", "/verify-email?x", "", null]) {
      expect(safeNextPath(bad)).toBeNull();
    }
    expect(nextLabel("/checkout")).toBe("checkout");
    expect(routes.signIn("/checkout")).toBe("/sign-in?next=%2Fcheckout");
    expect(routes.signIn("/")).toBe("/sign-in");
  });
});

describe("sign in", () => {
  it("validates in place, never accepts a real address, and returns to the original page", async () => {
    nav.search = new URLSearchParams({ next: "/checkout" });
    renderUi(<SignInForm />);
    expect(screen.getByText(/return to checkout/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const summary = screen.getByRole("alert", { name: /Check 2 fields/ });
    await waitFor(() => expect(summary).toHaveFocus());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "someone@gmail.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "demo-pass-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(/Please don.t use a real email/, { selector: "span" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: DEMO_WRONG_EMAIL } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("button", { name: "Signing in…" })).toHaveAttribute("aria-disabled", "true");
    await finishPending();
    expect(screen.getByText(/don.t match a demo account/).closest("[role=alert]")).not.toBeNull();
    expect(screen.getByLabelText("Password")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "demo-pass-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/checkout");
    expect(JSON.parse(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY) ?? "null")).toEqual({
      name: "Sample Student",
      email: "student@example.com",
      verified: true,
    });
    expect(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY)).not.toMatch(/demo-pass/);
  });

  it("shows and hides the password with a real toggle button", () => {
    renderUi(<SignInForm />);
    const password = screen.getByLabelText("Password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(toggle);
    expect(password).toHaveAttribute("type", "text");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("links to recovery and sign-up, keeping the return path", () => {
    nav.search = new URLSearchParams({ next: "/wishlist" });
    renderUi(<SignInForm />);
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password?next=%2Fwishlist");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/sign-up?next=%2Fwishlist");
  });
});

describe("sign up and verification", () => {
  it("asks only for a name, an example email and a password, then sends the student to verify", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    nav.search = new URLSearchParams({ next: "/checkout" });
    const { container } = renderUi(<SignUpForm />);
    expect(container.querySelectorAll("input")).toHaveLength(3);
    const labels = Array.from(container.querySelectorAll("label"), (label) => label.textContent).join(" ");
    expect(labels).not.toMatch(/birth|age|school|phone/i);
    expect(passwordRules("short").every((rule) => rule.met)).toBe(false);
    expect(passwordRules("longenough1").every((rule) => rule.met)).toBe(true);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/verify-email?next=%2Fcheckout");
    expect(JSON.parse(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY) ?? "null")).toMatchObject({ verified: false });
  });

  it("verifies with the on-screen demo link and continues to the original page", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify({ name: "Alex", email: "alex@example.com", verified: false }));
    nav.search = new URLSearchParams({ next: "/checkout" });
    renderUi(<VerifyEmailPanel />);
    expect(await screen.findByRole("heading", { level: 1, name: "Verify your email" })).toBeInTheDocument();
    expect(screen.getByText(/This demo sends no email/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open the demo verification link" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Email verified" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to checkout" })).toHaveAttribute("href", "/checkout");
  });

  it("shows the expired-link and nothing-to-verify states", async () => {
    nav.search = new URLSearchParams({ status: "expired" });
    const { unmount } = renderUi(<VerifyEmailPanel />);
    expect(await screen.findByRole("heading", { level: 1, name: "This verification link has expired" })).toBeInTheDocument();
    unmount();
    nav.search = new URLSearchParams();
    renderUi(<VerifyEmailPanel />);
    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to verify" })).toBeInTheDocument();
  });
});

describe("password recovery", () => {
  it("gives the same answer whether or not an account exists", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    renderUi(<ForgotPasswordForm />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nobody@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await finishPending();
    expect(screen.getByRole("heading", { level: 1, name: "Check your inbox" })).toBeInTheDocument();
    expect(screen.getByText(/If an account uses that address/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the demo reset link" })).toHaveAttribute("href", `/reset-password?token=${DEMO_RESET_TOKEN}`);
  });

  it("rejects an unknown link and checks that the new passwords match", async () => {
    nav.search = new URLSearchParams({ token: "old-link" });
    const { unmount } = renderUi(<ResetPasswordForm />);
    expect(screen.getByRole("heading", { level: 1, name: "This link has expired" })).toBeInTheDocument();
    unmount();

    nav.search = new URLSearchParams({ token: DEMO_RESET_TOKEN });
    renderUi(<ResetPasswordForm />);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "longenough1" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByText("The passwords don’t match.").length).toBeGreaterThan(0);
  });
});

const SAVED_PACK: SavedItem = {
  id: "caie-igcse-mathematics-0580-topical-papers",
  kind: "product",
  title: "Mathematics 0580 Topical Past Papers",
  board: "caie",
  boardCode: "CAIE",
  context: "IGCSE · Mathematics",
  category: "Topical Past Papers",
  href: "/products/caie-igcse-mathematics-0580-topical-papers",
};
const SAVED_COURSE: SavedItem = { ...SAVED_PACK, id: "course-x", kind: "course", title: "Course X", href: "/courses/course-x" };
const SAVED_IB: SavedItem = { ...SAVED_PACK, id: "ib-pack", board: "ib", boardCode: "IB", title: "IB pack", href: "/products/ib-pack" };

describe("wishlist", () => {
  it("saves and unsaves with a pressed toggle", async () => {
    renderUi(<SaveButton item={SAVED_PACK} />);
    const toggle = await screen.findByRole("button", { name: "Save" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(await screen.findByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "View wishlist" })).toHaveAttribute("href", "/wishlist");
    expect(JSON.parse(window.sessionStorage.getItem(WISHLIST_STORAGE_KEY) ?? "[]")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Saved" }));
    expect(window.sessionStorage.getItem(WISHLIST_STORAGE_KEY)).toBeNull();
  });

  it("groups saved items by board, the current board first", () => {
    expect(groupByBoard([SAVED_IB, SAVED_PACK, SAVED_COURSE], "caie").map((group) => [group.board, group.items.length])).toEqual([
      ["caie", 2],
      ["ib", 1],
    ]);
  });

  it("lists, adds a course to the cart, and removes with focus kept in the list", async () => {
    window.sessionStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([SAVED_COURSE, SAVED_PACK]));
    renderUi(<WishlistContents />);
    expect(await screen.findByRole("heading", { level: 2, name: /CAIE/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Choose papers for ${SAVED_PACK.title}` })).toHaveAttribute("href", `${SAVED_PACK.href}#options`);
    fireEvent.click(screen.getByRole("button", { name: `Add ${SAVED_COURSE.title} to cart` }));
    expect(await screen.findByRole("link", { name: "In your cart" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `Remove ${SAVED_COURSE.title} from wishlist` }));
    const next = await screen.findByRole("button", { name: `Remove ${SAVED_PACK.title} from wishlist` });
    await waitFor(() => expect(next).toHaveFocus());
    fireEvent.click(next);
    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/Past papers aren.t saved here/);
  });
});

describe("help centre", () => {
  it("covers every required topic and tags each unresolved answer", () => {
    expect(HELP_CATEGORIES.map((category) => category.id)).toEqual([
      "finding-resources",
      "past-paper-viewer",
      "study-packs",
      "courses",
      "pro",
      "account",
      "orders",
    ]);
    renderUi(<HelpPage />);
    const undecided = HELP_CATEGORIES.flatMap((category) => category.items).filter((item) => item.undecided);
    expect(screen.getAllByText("Not decided", { selector: ".pfaq__tag" })).toHaveLength(undecided.length);
    const topics = screen.getByRole("navigation", { name: "Help topics" });
    expect(within(topics).getAllByRole("link")).toHaveLength(HELP_CATEGORIES.length);
    expect(document.body.textContent).not.toMatch(INVENTED);
  });

  it("opens an answer with its button", () => {
    renderUi(<HelpPage />);
    const question = screen.getByRole("button", { name: "Does Pro renew automatically?" });
    expect(question).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/exam-session pass\. It lasts until that session's date and never renews/)).toBeVisible();
  });
});

describe("contact support", () => {
  it("validates locally, takes the topic from the URL and says nothing was sent", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    nav.search = new URLSearchParams({ topic: "orders" });
    const { container } = renderUi(<ContactForm />);
    expect(selectedOption(screen.getByLabelText("What is it about?"))).toBe("Orders and fulfilment");
    expect(container.querySelector('input[type="file"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Send (demo)" }));
    expect(screen.getByLabelText("Email for the reply")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Your question")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("Email for the reply"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "Where can I find the 2024 papers for 0580?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send (demo)" }));
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("heading", { level: 2, name: "Demo: your message was not sent" })).toBeInTheDocument();
  });

  it("about says nothing it can't back up", () => {
    renderUi(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1, name: "About PapaCambridge" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(INVENTED);
    expect(document.body.textContent).not.toMatch(/\b(founded|since \d{4}|award|trusted by|million|accredited|official partner)\b/i);
  });
});

describe("draft policies", () => {
  it("builds the four notices, each marked as a draft that is not in force", async () => {
    expect(generateStaticParams()).toEqual([{ doc: "terms" }, { doc: "privacy" }, { doc: "refunds" }, { doc: "cookies" }]);
    for (const doc of LEGAL_DOCS) {
      const { unmount } = renderUi(await LegalPage({ params: Promise.resolve({ doc: doc.id }) } as PageProps<"/legal/[doc]">));
      expect(screen.getByRole("heading", { level: 1, name: doc.title })).toBeInTheDocument();
      expect(screen.getByText(/Draft layout, not in force/)).toBeInTheDocument();
      expect(within(screen.getByRole("navigation", { name: "On this page" })).getAllByRole("link").length).toBeGreaterThan(
        doc.sections.length,
      );
      expect(document.body.textContent).not.toMatch(INVENTED);
      unmount();
    }
    await expect(LegalPage({ params: Promise.resolve({ doc: "gdpr" }) } as PageProps<"/legal/[doc]">)).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("lists exactly the storage keys the source uses", async () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== "test") walk(path);
        } else if (/\.(ts|tsx)$/.test(name)) files.push(path);
      }
    };
    walk(SRC);
    walk(resolve(SRC, "../../../packages/theme/src"));
    const used = new Set<string>();
    for (const file of files) {
      if (file.endsWith("data/legal.ts")) continue;
      for (const match of readFileSync(file, "utf8").matchAll(/["'`](pc_[a-z0-9_]+)(:?)/g)) used.add(match[1] + (match[2] ? ":…" : ""));
    }
    expect(new Set(PREVIEW_STORAGE.map((entry) => entry.key))).toEqual(used);

    renderUi(await LegalPage({ params: Promise.resolve({ doc: "cookies" }) } as PageProps<"/legal/[doc]">));
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(PREVIEW_STORAGE.length + 1);
    expect(document.body.textContent).toMatch(/sets no cookies/);
  });
});

describe("shared states and build hygiene", () => {
  it("matches the 404 message to the kind of page asked for", () => {
    expect(notFoundCopy("/products/nope").primary.href).toBe("/products");
    expect(notFoundCopy("/courses/nope").primary.href).toBe("/courses");
    expect(notFoundCopy("/legal/nope").primary.href).toBe("/legal/terms");
    expect(notFoundCopy("/boards/zz").primary.href).toBe("/boards");
  });

  it("guards reviewer-only controls with the literal production check, which the build can remove", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx$/.test(name) && /SHOW_PROTOTYPE_QA_CONTROLS/.test(readFileSync(path, "utf8"))) offenders.push(path);
      }
    };
    walk(resolve(SRC, "components"));
    walk(resolve(SRC, "app"));
    expect(offenders).toEqual([]);
  });

  it("keeps the new route stylesheets on theme tokens", () => {
    for (const sheet of ["app/(info)/info.css", "app/(focus)/focus.css"]) {
      const css = readFileSync(resolve(SRC, sheet), "utf8");
      expect(css.startsWith("/*")).toBe(true);
      expect(css).toMatch(/@layer theme, base, components, utilities;/);
      expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
