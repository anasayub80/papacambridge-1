import { GoogleChoice } from "@/components/auth/shared-steps";
import CartPage from "@/app/cart/page";
import { SampleFootnote } from "@/components/learner/parts";
import { AppProviders } from "@/components/providers";
import { annotationStore } from "@/components/workspace/annotations/store";
import { assistantUi } from "@/components/workspace/assistant/assistant-session";
import { assistantStore } from "@/components/workspace/assistant/assistant-store";
import { PaperWorkspace } from "@/components/workspace/paper-workspace";
import { resetPageTone } from "@/components/workspace/page-tone";
import { notFoundCopy } from "@/components/states/not-found-copy";
import { relativeDay } from "@/data/learner";
import { useOwnedIds } from "@/lib/account/owned-items";
import { checkPassword, isSamplePhone } from "@/lib/demo-auth";
import { DEMO_ACCOUNT_KEY, DEMO_OWNED_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { parseFixtures } from "@/lib/learner-fixtures";
import { LEARNER_FIXTURES_KEY, profileFor, SAMPLE_PROFILE, useLearnerSession } from "@/lib/learner-state";
import { fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Batch H (real-content integration, 12 Dec 2026): synthetic student data and reviewer controls load
 * only in the fixture environment (PC_FIXTURES=1, which Vitest sets). These tests stub it to "0" to
 * check what an ordinary build shows, and check the guards that let a default build drop them.
 */

const nav = { pathname: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42" };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => nav.pathname,
}));

// PDF.js cannot run in jsdom: every document stays in its loading state.
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => {})),
  openPdf: vi.fn(() => ({ promise: new Promise(() => {}), destroy: vi.fn() })),
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "test" && name !== "admin" && name !== "parent") sourceFiles(path, out);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
  }
  return out;
}

/**
 * Whether a source file uses NODE_ENV outside the guards it may use. The Parent / Guardian prototype's
 * own literal is allowed where its checkout field and invitation notice sit (Phase 1D.3B;
 * parent-boundary.test.ts checks them) and where the student's Parents and guardians section is wired
 * in (1B.12B; guardian-links-boundary.test.ts checks them); any other NODE_ENV use is not. The demo
 * flashcard decks (owner brief, 17 Dec 2026) are demo content, not a reviewer control: they show in
 * `pnpm dev` and the test deployment and leave a default production build, by this literal in these two
 * files only (flashcards-discovery.test.tsx). Their sample progress stays PC_FIXTURES-only. The student's
 * "Simulate the guardian's side" (1B.12B, approved 1B.12A §9.4) may use exactly the parent's stricter
 * reviewer literal, which no production build passes, and only in components/account/guardians/.
 */
function usesNodeEnvOutsideItsGuards(path: string, source: string): boolean {
  let text = source.replaceAll('process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"', "");
  if (/data\/learning\/(demo\/index|flashcard-subjects)\.ts$/.test(path)) text = text.replaceAll('process.env.NODE_ENV !== "production" || process.env.PC_FIXTURES === "1"', "");
  if (path.startsWith("components/account/guardians/")) text = text.replaceAll('process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"', "");
  return /process\.env\.NODE_ENV/.test(text);
}

const ordinary = () => vi.stubEnv("PC_FIXTURES", "0");
const signInAsSample = () => window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("fixture guard (PC_FIXTURES)", () => {
  it("is inlined by next.config as \"1\" or \"0\", and tests run with fixtures", () => {
    const config = readFileSync(resolve(SRC, "../next.config.ts"), "utf8");
    expect(config).toContain('PC_FIXTURES: process.env.PC_FIXTURES === "1" ? "1" : "0"');
    // The Vercel test deployment shows the test data unless the Vercel project sets PC_FIXTURES
    // (owner request, 12 Dec 2026). Only Vercel builds: local builds keep the default.
    expect(config).toContain('if (process.env.VERCEL === "1" && !process.env.PC_FIXTURES) process.env.PC_FIXTURES = "1";');
    expect(readFileSync(resolve(SRC, "../vitest.config.ts"), "utf8")).toMatch(/env: \{ PC_FIXTURES: "1" \}/);
    expect(process.env.PC_FIXTURES).toBe("1");
  });

  it("guards reviewer controls with PC_FIXTURES, not NODE_ENV (the admin and guardian prototypes keep their own guards)", () => {
    // The content review gate (real-content integration) is not a reviewer control: it is the server's
    // hard stop that keeps imported content out of every production build, tested in content-review.test.ts.
    const offenders = sourceFiles(SRC)
      .filter((file) => !file.endsWith("lib/admin-paths.ts") && !file.endsWith("lib/parent-paths.ts") && !file.endsWith("lib/content/review.ts"))
      .filter((file) => usesNodeEnvOutsideItsGuards(relative(SRC, file).split("\\").join("/"), readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it("allows the student's guardian simulation only the stricter reviewer literal, and only in its own folder (1B.12B)", () => {
    const strict = 'process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"';
    // In components/account/guardians, exactly the stricter literal is allowed: no production build has it.
    expect(usesNodeEnvOutsideItsGuards("components/account/guardians/parts.tsx", `const Sim = ${strict} ? a : null;`)).toBe(false);
    // Anything looser, or any other NODE_ENV use, is still an offence there.
    expect(usesNodeEnvOutsideItsGuards("components/account/guardians/parts.tsx", 'const Sim = process.env.NODE_ENV !== "production" ? a : null;')).toBe(true);
    expect(usesNodeEnvOutsideItsGuards("components/account/guardians/parts.tsx", 'const Sim = process.env.NODE_ENV === "development" && process.env.PC_FIXTURES === "1" ? a : null;')).toBe(true);
    expect(usesNodeEnvOutsideItsGuards("components/account/guardians/parts.tsx", 'const Sim = process.env.NODE_ENV !== "production" || process.env.PC_FIXTURES === "1" ? a : null;')).toBe(true);
    // The same literal anywhere else in learner or public code is still an offence.
    for (const elsewhere of ["components/account/overview.tsx", "components/learner/home-dashboard.tsx", "components/account/guardians-extra.tsx", "lib/guardian-links/student-store.ts"]) {
      expect(usesNodeEnvOutsideItsGuards(elsewhere, `const Sim = ${strict} ? a : null;`), elsewhere).toBe(true);
    }
    // And the folder uses it: the reviewer simulation is loaded behind it.
    expect(read("components/account/guardians/parts.tsx")).toContain(`${strict}\n    ? dynamic(() => import("./guardian-sim")`);
  });

  it("keeps the imported-content readers out of browser code", () => {
    // lib/content reads the private content folder on the server; no client component may import it.
    const clientImporters = sourceFiles(SRC)
      .filter((file) => /^\s*["']use client["']/.test(readFileSync(file, "utf8")))
      .filter((file) => /from\s+"(@\/lib\/content\/(?!model")[^"]+|[^"]*\/content-review\/[^"]+)"/.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file));
    expect(clientImporters).toEqual([]);
  });

  it("loads reviewer and sample-reply modules only behind the literal guard", () => {
    const reviewerModule = /(?:import\s+(?!type\b)[^;]*?from\s+|import\()"[^"]*(cart-scenarios|prototype-states|assistant\/samples|sample-scenarios|marking\/adapter)[^"]*"/;
    const importers = sourceFiles(SRC).filter((file) => !/lib\/assistant\/(samples|marking)\//.test(file) && reviewerModule.test(readFileSync(file, "utf8")));
    expect(importers.map((file) => relative(SRC, file)).sort()).toEqual([
      "components/cart/cart-page.tsx",
      "components/learner/learner-shell.tsx",
      "components/learning/study-shell.tsx",
      "components/workspace/assistant/assistant-body.tsx",
      "lib/progress/use-progress.ts",
    ]);
    for (const file of importers) expect(readFileSync(file, "utf8"), file).toContain('process.env.PC_FIXTURES === "1"');
  });

  it("keeps the sample student's shortcuts behind the guard", () => {
    expect(read("components/checkout/checkout-flow.tsx")).toMatch(/process\.env\.PC_FIXTURES === "1" \? \(\s*<button[\s\S]{0,600}Use the demo account/);
    expect(read("app/prototype/pro-access/page.tsx")).toContain('if (process.env.PC_FIXTURES !== "1") notFound();');
    // Its 404 doesn't call it a course (only the course player under /prototype is one).
    expect(notFoundCopy("/prototype/pro-access").primary.href).toBe("/boards");
    expect(notFoundCopy("/prototype/course-player/nope").primary.href).toBe("/courses");
  });

  it("describes sample orders, passes and topic progress as samples only in the fixture environment", () => {
    const sampleWording: ReadonlyArray<readonly [string, string]> = [
      ["components/account/orders.tsx", "Your sample orders"],
      ["components/account/orders.tsx", "Sample orders for this prototype"],
      ["components/learner/account-pages.tsx", "the pass is a sample from a fixed date"],
      ["components/learner/topic-workspace.tsx", "elsewhere it is sample"],
      ["components/learner/parts.tsx", "a demo account with sample data"],
    ];
    for (const [file, words] of sampleWording) {
      const source = read(file);
      const at = source.indexOf(words);
      expect(at, `${file}: ${words}`).toBeGreaterThan(0);
      // The wording sits in the fixture branch: the nearest guard before it is the literal check.
      expect(source.slice(Math.max(0, at - 400), at), `${file}: ${words}`).toContain('process.env.PC_FIXTURES === "1"');
    }
  });
});

describe("the ordinary experience (PC_FIXTURES=0)", () => {
  it("ignores the hidden fixture switch", () => {
    const raw = JSON.stringify({ access: "active", activity: "sample", progress: "sample" });
    expect(parseFixtures(raw)).toEqual({ access: "active", activity: "sample", progress: "sample" });
    ordinary();
    expect(parseFixtures(raw)).toEqual({});
  });

  it("treats the sample student's address as an ordinary new student", async () => {
    expect(profileFor(SAMPLE_STUDENT.email, [])).toBe(SAMPLE_PROFILE);
    ordinary();
    expect(profileFor(SAMPLE_STUDENT.email, [])).toBeNull();

    signInAsSample();
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active", activity: "sample" }));
    const { result } = renderHook(() => useLearnerSession());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    if (result.current.status !== "ready") throw new Error("not ready");
    expect(result.current.session.activity).toBe("none");
    expect(result.current.session.accessState).toBe("free");
    expect(result.current.session.access).toBeNull();
    expect(result.current.session.profile).toBeNull();
  });

  it("owns nothing: no sample purchases and no cart scenario", async () => {
    signInAsSample();
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify(["caie-igcse-physics-0625-yearly-solved-papers"]));
    const withFixtures = renderHook(() => useOwnedIds());
    await waitFor(() => expect(withFixtures.result.current.length).toBeGreaterThan(1));
    withFixtures.unmount();

    ordinary();
    const { result } = renderHook(() => useOwnedIds());
    await new Promise((settle) => setTimeout(settle, 0));
    expect(result.current).toEqual([]);
  });

  it("has no reviewer accounts in the demo sign-in", () => {
    expect(checkPassword("wrong@example.com")).toBe("wrong");
    expect(isSamplePhone("GB", "07700 900123")).toBe(true);
    ordinary();
    expect(checkPassword("wrong@example.com")).toBe("ok");
    expect(checkPassword("two-step@example.com")).toBe("ok");
    expect(isSamplePhone("GB", "07700 900123")).toBe(false);

    render(<GoogleChoice onAccount={vi.fn()} onFail={vi.fn()} />);
    expect(screen.queryByText(SAMPLE_STUDENT.name)).not.toBeInTheDocument();
    expect(screen.queryByText("Show a failed Google sign-in")).not.toBeInTheDocument();
    expect(screen.getByText("Continue with a demo account")).toBeInTheDocument();
  });

  it("says where activity is kept instead of calling it sample data", () => {
    ordinary();
    render(<SampleFootnote />);
    expect(screen.queryByText(/sample data/)).not.toBeInTheDocument();
    expect(screen.getByText(/Accounts aren’t connected yet, so your activity is kept in this browser only/)).toBeInTheDocument();
  });

  it("dates the student's own records against today, not the fixed sample date", () => {
    expect(relativeDay("2026-12-07")).toBe("Yesterday");
    ordinary();
    expect(relativeDay(new Date().toISOString().slice(0, 10))).toBe("Today");
  });

  it("shows no cart scenarios panel", () => {
    nav.pathname = "/cart";
    ordinary();
    render(
      <AppProviders>
        <CartPage />
      </AppProviders>,
    );
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.queryByText(/Prototype scenarios/)).not.toBeInTheDocument();
  });

  it("says the study assistant isn't connected, even with a sample pass in the tab", async () => {
    nav.pathname = "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42";
    annotationStore.reset();
    assistantStore.resetAll();
    assistantUi.reset();
    resetPageTone();
    window.history.replaceState(null, "", nav.pathname);
    ordinary();
    signInAsSample();
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active" }));
    render(
      <AppProviders>
        <PaperWorkspace
          board="caie"
          qualificationSlug="igcse"
          qualificationName="IGCSE"
          subjectSlug="mathematics-0580"
          itemSlug="2025-mj-42"
          initialDoc={null}
          initialView="single"
          initialSide={null}
        />
      </AppProviders>,
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Study Assistant" })[0]!);
    const panel = await screen.findByRole("complementary", { name: "Study assistant" });
    expect(await within(panel).findByText("The study assistant isn’t connected yet")).toBeInTheDocument();
    expect(within(panel).getByRole("textbox", { name: "Message to the study assistant" })).toBeDisabled();
    expect(within(panel).queryByText(/Preview states/)).not.toBeInTheDocument();
    expect(within(panel).queryByText(/Ask about/)).not.toBeInTheDocument();
  });
});
