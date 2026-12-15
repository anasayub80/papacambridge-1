import { AuthFrame } from "@/components/auth/auth-frame";
import { ForgotPasswordFlow, ResetPasswordFlow, VerifyEmailFlow } from "@/components/auth/recovery-flows";
import { GOOGLE_FAILED } from "@/components/auth/shared-steps";
import { SignInFlow } from "@/components/auth/sign-in-flow";
import { SignUpFlow } from "@/components/auth/sign-up-flow";
import { AppProviders } from "@/components/providers";
import {
  AUTH_PENDING_MS,
  DEMO_CODE,
  DEMO_RECOVERY_CODE,
  DEMO_RESET_TOKEN,
  DEMO_TWO_STEP_EMAIL,
  DEMO_VERIFY_TOKEN,
  DEMO_WRONG_EMAIL,
  isFictionalNumber,
  passwordRules,
  phoneProblem,
} from "@/lib/demo-auth";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { isAuthPath, isFocusedPath } from "@/lib/focused-paths";
import { safeNextPath } from "@/lib/next-path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => window.location.pathname,
}));

const SRC = resolve(import.meta.dirname, "..");

/** The account screens read their query from the address bar. */
function at(url: string) {
  window.history.replaceState(null, "", url);
}
function renderUi(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}
async function finishPending() {
  await act(async () => {
    vi.advanceTimersByTime(AUTH_PENDING_MS);
  });
}
const stored = () => JSON.parse(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY) ?? "null");
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const heading = () => screen.getByRole("heading", { level: 1 });

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  at("/");
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  // The prototype never sends anything anywhere.
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  at("/");
});

/** Email step to password step for `email`. */
function toPassword(email: string) {
  type("Email", email);
  press("Continue");
}

describe("sign in: email first", () => {
  it("opens with the email, Google, Phone, remember-device and create-account, keeping the return path", () => {
    at("/sign-in?next=%2Fwishlist");
    renderUi(<SignInFlow />);
    expect(heading()).toHaveTextContent("Sign in");
    expect(screen.getByText("Use your PapaCambridge Account")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    // Browser autofill can offer the address (QA-37).
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByRole("button", { name: "Google" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Phone" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Remember this device" })).toBeChecked();
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up?next=%2Fwishlist");
    expect(screen.getByRole("button", { name: "Continue" })).toHaveAttribute("type", "submit");
  });

  it("never accepts a real address, then shows the account chip and the password step", () => {
    at("/sign-in?next=%2Fwishlist");
    renderUi(<SignInFlow />);
    press("Continue");
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    toPassword("someone@gmail.com");
    expect(screen.getByText(/Please don't use a real email/)).toBeInTheDocument();
    expect(heading()).toHaveTextContent("Sign in");

    toPassword("student@example.com");
    expect(heading()).toHaveTextContent("Welcome");
    expect(document.title).toBe("Welcome · PapaCambridge");
    expect(screen.getByRole("button", { name: "student@example.com. Use a different email" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password?next=%2Fwishlist");
    // Password managers still get the account on the password step, from its hidden field (QA-37).
    const account = document.querySelector<HTMLInputElement>('input[name="email"][hidden]');
    expect(account).toHaveAttribute("autocomplete", "username");
    expect(account).toHaveValue("student@example.com");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");

    // The emailed code leads until a password is typed; then the password's button does.
    const codeButton = screen.getByRole("button", { name: "Email me a code" });
    expect(codeButton).toHaveClass("au-btn--primary");
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveClass("au-btn--outline");
    type("Password", "x");
    expect(codeButton).toHaveClass("au-btn--outline");
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveClass("au-btn--primary");

    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("checkbox", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");

    // Back to the email step through the chip, with the address kept.
    press("student@example.com. Use a different email");
    expect(heading()).toHaveTextContent("Sign in");
    expect(screen.getByLabelText("Email")).toHaveValue("student@example.com");
  });

  it("shows the wrong-password state, then signs in and returns to the original page", async () => {
    at("/sign-in?next=%2Fcheckout");
    renderUi(<SignInFlow />);
    toPassword(DEMO_WRONG_EMAIL);
    type("Password", "demo-pass-1");
    press("Sign in");
    expect(screen.getByRole("button", { name: "Signing in…" })).toHaveAttribute("aria-disabled", "true");
    await finishPending();
    expect(screen.getByText(/Wrong password\. Try again/)).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");

    press(`${DEMO_WRONG_EMAIL}. Use a different email`);
    toPassword("student@example.com");
    type("Password", "demo-pass-1");
    press("Sign in");
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/checkout");
    expect(stored()).toEqual({ name: "Sample Student", email: "student@example.com", verified: true });
    expect(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY)).not.toMatch(/demo-pass/);
  });

  it("signs in with an emailed code (demo: none is sent) and rejects a wrong one", async () => {
    at("/sign-in");
    renderUi(<SignInFlow />);
    toPassword("alex@example.com");
    press("Email me a code");
    await finishPending();
    expect(heading()).toHaveTextContent("Check your email");
    expect(screen.getByRole("button", { name: /Send a new code/ })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Enter the 6-digit code we emailed you"), { target: { value: "12ab" } });
    expect(screen.getByLabelText("Enter the 6-digit code we emailed you")).toHaveValue("12");
    press("Sign in");
    expect(screen.getByText("Enter all 6 digits.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Enter the 6-digit code we emailed you"), { target: { value: "111111" } });
    press("Sign in");
    await finishPending();
    expect(screen.getByText(/That code isn.t right/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Enter the 6-digit code we emailed you"), { target: { value: DEMO_CODE } });
    press("Sign in");
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/learn");
    expect(stored()).toMatchObject({ email: "alex@example.com", verified: true });
  });

  it("offers a code-first sign-in from ?method=code", async () => {
    at("/sign-in?method=code");
    renderUi(<SignInFlow />);
    expect(heading()).toHaveTextContent("Sign in with a code");
    type("Email", "alex@example.com");
    press("Send code");
    await finishPending();
    expect(heading()).toHaveTextContent("Check your email");
  });

  it("asks for 2-Step Verification for the demo address that has it, with other ways to confirm", async () => {
    at("/sign-in");
    renderUi(<SignInFlow />);
    toPassword(DEMO_TWO_STEP_EMAIL);
    type("Password", "demo-pass-1");
    press("Sign in");
    await finishPending();
    expect(heading()).toHaveTextContent("2-Step Verification");
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();

    press("Try another way");
    press("Use your passkey");
    press("Use passkey");
    await finishPending();
    expect(screen.getByRole("alert")).toHaveTextContent(/Passkeys aren.t available in this prototype/);

    press("Try another way");
    press("Enter a recovery code");
    type("Recovery code", DEMO_RECOVERY_CODE);
    press("Verify");
    await finishPending();
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/learn");
    expect(stored()).toMatchObject({ email: DEMO_TWO_STEP_EMAIL, verified: true });
  });

  it("shows the signed-in state and signs out of the demo", () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    at("/sign-in");
    renderUi(<SignInFlow />);
    expect(heading()).toHaveTextContent("You’re signed in");
    expect(screen.getByRole("link", { name: "Go to my learning" })).toHaveAttribute("href", "/learn");
    press("Sign out of demo");
    expect(heading()).toHaveTextContent("Sign in");
    expect(stored()).toBeNull();
  });
  it("shows no step counter on sign-up's signed-in screen (QA-32)", () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    at("/sign-up");
    renderUi(<SignUpFlow />);
    expect(heading()).toHaveTextContent("You’re signed in");
    expect(screen.queryByText(/^Step \d of \d$/)).toBeNull();
  });
});

describe("sign in: Google and phone prototypes", () => {
  it("opens a demo Google choice, shows the failure, and signs a new student in", async () => {
    at("/sign-in");
    renderUi(<SignInFlow />);
    press("Google");
    expect(screen.getByRole("button", { name: "Google" })).toHaveAttribute("aria-disabled", "true");
    await finishPending();
    expect(heading()).toHaveTextContent("Continue with Google");
    expect(screen.getByText(/no Google account is used and nothing is sent to Google/)).toBeInTheDocument();

    press(/Show a failed Google sign-in/);
    expect(heading()).toHaveTextContent("Sign in");
    expect(screen.getByRole("alert")).toHaveTextContent(GOOGLE_FAILED);

    press("Google");
    await finishPending();
    press(/new\.student@example\.com/);
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/learn");
    expect(stored()).toMatchObject({ email: "new.student@example.com", verified: true });
  });

  it("accepts only numbers reserved for fiction and keeps no number", async () => {
    expect(isFictionalNumber("GB", "07700 900123")).toBe(true);
    expect(isFictionalNumber("GB", "+44 7700 900999".replace("+44 ", "0"))).toBe(true);
    expect(isFictionalNumber("GB", "07911 123456")).toBe(false);
    expect(isFictionalNumber("US", "201-555-0123")).toBe(true);
    expect(isFictionalNumber("US", "201-555-0200")).toBe(false);
    expect(phoneProblem("GB", "")).toBe("Enter your phone number.");

    at("/sign-in?method=phone");
    renderUi(<SignInFlow />);
    expect(heading()).toHaveTextContent("Sign in with your phone");
    type("Phone number", "07911 123456");
    press("Send code");
    expect(screen.getByText(/only accepts numbers reserved for fiction/)).toBeInTheDocument();

    type("Phone number", "07700 900123");
    press("Send code");
    await finishPending();
    expect(heading()).toHaveTextContent("Enter the code");
    type("6-digit code", DEMO_CODE);
    press("Sign in");
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/learn");
    expect(stored()).toEqual(SAMPLE_STUDENT);
    expect(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY)).not.toMatch(/7700/);
  });

  it("links a new fictional number to an example email after its code", async () => {
    at("/sign-in");
    renderUi(<SignInFlow />);
    press("Phone");
    type("Phone number", "07700 900456");
    press("Send code");
    await finishPending();
    type("6-digit code", DEMO_CODE);
    press("Sign in");
    await finishPending();
    expect(heading()).toHaveTextContent("Add your email");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Name (optional)")).toHaveAttribute("autocomplete", "name");
    type("Email", "alex@example.com");
    type("Name (optional)", "Alex");
    press("Continue");
    await finishPending();
    expect(heading()).toHaveTextContent("Verify your email");
    type("6-digit code", DEMO_CODE);
    press("Verify email");
    await finishPending();
    expect(stored()).toEqual({ name: "Alex", email: "alex@example.com", verified: true });
  });
});

describe("sign up", () => {
  it("asks only for a name and an example email, then a password, then the emailed code", async () => {
    expect(passwordRules("short").every((rule) => rule.ok)).toBe(false);
    expect(passwordRules("longenough1").every((rule) => rule.ok)).toBe(true);

    at("/sign-up?next=%2Fcheckout");
    const { container } = renderUi(<SignUpFlow />);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(heading()).toHaveTextContent("Create a PapaCambridge Account");
    expect(container.querySelectorAll("input")).toHaveLength(2);
    const labels = Array.from(container.querySelectorAll("label"), (label) => label.textContent).join(" ");
    expect(labels).not.toMatch(/birth|\bage\b|school|phone|gender|address/i);
    // The browser may fill in the student's own name and email (WCAG 1.3.5, QA-22).
    expect(container.querySelector("#su-name")).toHaveAttribute("autocomplete", "name");
    expect(container.querySelector("#su-email")).toHaveAttribute("autocomplete", "email");

    type("Email", "alex@example.com");
    press("Continue");
    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
    expect(heading()).toHaveTextContent("Create a strong password");
    type("Password", "short");
    press("Create account");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    type("Password", "longenough1");
    press("Create account");
    await finishPending();
    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(heading()).toHaveTextContent("Verify your email");
    expect(stored()).toEqual({ name: "Alex", email: "alex@example.com", verified: false });
    expect(window.sessionStorage.getItem(DEMO_ACCOUNT_KEY)).not.toMatch(/longenough/);

    type("6-digit code", DEMO_CODE);
    press("Verify email");
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/checkout");
    expect(stored()).toMatchObject({ verified: true });
  });

  it("sends a new student to the welcome steps, and Phone to the phone sign-in", async () => {
    at("/sign-up");
    renderUi(<SignUpFlow />);
    press("Phone");
    expect(nav.push).toHaveBeenLastCalledWith("/sign-in?method=phone");
    type("Email", "alex@example.com");
    press("Continue");
    type("Password", "longenough1");
    press("Create account");
    await finishPending();
    type("6-digit code", DEMO_CODE);
    press("Verify email");
    await finishPending();
    expect(nav.push).toHaveBeenLastCalledWith("/learn/welcome");
  });
});

describe("password recovery", () => {
  it("gives the same answer whether or not an account exists and offers a code instead", async () => {
    at("/forgot-password");
    renderUi(<ForgotPasswordFlow />);
    expect(screen.getByRole("link", { name: "Sign in with a code we email you" })).toHaveAttribute("href", "/sign-in?method=code");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    type("Email", "nobody@example.com");
    press("Send reset link");
    await finishPending();
    expect(heading()).toHaveTextContent("Check your email");
    expect(screen.getByRole("status")).toHaveTextContent("If nobody@example.com has a PapaCambridge Account, a reset link is on its way.");
    expect(screen.getByRole("link", { name: "Open the demo reset link" })).toHaveAttribute("href", `/reset-password?token=${DEMO_RESET_TOKEN}`);
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/sign-in");
  });

  it("refuses an incomplete or old link and takes the token out of the address bar", () => {
    at("/reset-password");
    const { unmount } = renderUi(<ResetPasswordFlow />);
    expect(screen.getByRole("alert")).toHaveTextContent(/incomplete/);
    unmount();

    at("/reset-password?token=old-link");
    renderUi(<ResetPasswordFlow />);
    expect(window.location.search).toBe("");
    expect(screen.getByRole("alert")).toHaveTextContent(/expired or was already used/);
    expect(screen.getByRole("button", { name: "Change password" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Need a new link?" })).toHaveAttribute("href", "/forgot-password");
  });

  it("checks the new passwords match, then confirms the change", async () => {
    at(`/reset-password?token=${DEMO_RESET_TOKEN}`);
    renderUi(<ResetPasswordFlow />);
    expect(window.location.search).toBe("");
    type("New password", "longenough1");
    type("Confirm new password", "different1");
    press("Change password");
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("The passwords don’t match.")).toBeInTheDocument();
    type("Confirm new password", "longenough1");
    press("Change password");
    await finishPending();
    expect(heading()).toHaveTextContent("Password changed");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });
});

describe("email verification", () => {
  it("verifies an unverified demo account with the code and continues to the original page", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify({ name: "Alex", email: "alex@example.com", verified: false }));
    at("/verify-email?next=%2Fcheckout");
    renderUi(<VerifyEmailFlow />);
    expect(heading()).toHaveTextContent("Verify your email");
    expect(screen.getByText("alex@example.com")).toBeInTheDocument();
    type("6-digit code", DEMO_CODE);
    press("Verify email");
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/checkout");
    expect(stored()).toMatchObject({ verified: true });
  });

  it("verifies with the demo link, keeping the return path", () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify({ name: "Alex", email: "alex@example.com", verified: false }));
    at(`/verify-email?token=${DEMO_VERIFY_TOKEN}&next=%2Fcheckout`);
    renderUi(<VerifyEmailFlow />);
    expect(window.location.search).toBe("?next=%2Fcheckout");
    expect(screen.getByRole("status")).toHaveTextContent("Email verified");
    expect(screen.getByRole("link", { name: "Continue to checkout" })).toHaveAttribute("href", "/checkout");
    expect(stored()).toMatchObject({ verified: true });
  });

  it("shows the expired-link and nothing-to-verify states", () => {
    at("/verify-email?status=expired");
    const { unmount } = renderUi(<VerifyEmailFlow />);
    expect(screen.getByRole("alert")).toHaveTextContent(/expired or was already used/);
    unmount();
    at("/verify-email");
    renderUi(<VerifyEmailFlow />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing to verify");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up");
  });
});

describe("account frame", () => {
  it("keeps the logo in place across steps and makes the page inert while a step is pending", async () => {
    at("/sign-in");
    renderUi(
      <AuthFrame>
        <SignInFlow />
      </AuthFrame>,
    );
    const [brand] = screen.getAllByRole("link", { name: "PapaCambridge home" });
    expect(screen.getByRole("navigation", { name: "Help and policies" })).toBeInTheDocument();
    expect(screen.getByText(/nothing you enter here is sent or stored/)).toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);

    toPassword("student@example.com");
    expect(screen.getAllByRole("link", { name: "PapaCambridge home" })[0]).toBe(brand);
    type("Password", "x");
    press("Sign in");
    expect(screen.getByRole("main")).toHaveAttribute("inert");
    expect(screen.getByText("Signing in to the demo. Nothing is sent.")).toBeInTheDocument();
    await finishPending();
    expect(nav.push).toHaveBeenCalledWith("/learn");
  });

  it("treats the account screens as their own shell, apart from checkout", () => {
    for (const path of ["/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/verify-email"]) {
      expect(isAuthPath(path)).toBe(true);
      expect(isFocusedPath(path)).toBe(true);
      expect(safeNextPath(path)).toBeNull();
    }
    expect(isAuthPath("/checkout")).toBe(false);
    expect(isFocusedPath("/checkout")).toBe(true);
  });
});

describe("account screens hygiene", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(path);
    }
  };
  walk(resolve(SRC, "components/auth"));
  walk(resolve(SRC, "app/(auth)"));
  files.push(resolve(SRC, "lib/demo-auth.ts"), resolve(SRC, "lib/phone-numbers.ts"));

  it("names no reference product and reaches no network, cookie or long-lived storage", () => {
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/tickring|vonka|papafy|bullbillion|save my exams|firebase|recaptcha|gsi\/client/i);
      expect(source, file).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|document\.cookie|localStorage|https?:\/\//);
    }
  });

  it("keeps the account stylesheet on theme tokens", () => {
    const css = readFileSync(resolve(SRC, "app/(auth)/auth.css"), "utf8");
    expect(css.startsWith("/*")).toBe(true);
    expect(css).toMatch(/@layer theme, base, components, utilities;/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/backdrop-filter|linear-gradient|radial-gradient/);
    expect(css).toMatch(/prefers-reduced-motion/);
  });
});
