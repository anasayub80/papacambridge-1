import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * Keeps the Parent / Guardian prototype (Phase 1D.2) isolated (owner-approved 1D.1, G5 and G20):
 * - public, learner and admin code never load parent modules (only the path check in lib/parent-paths.ts);
 * - parent code reads no learner, demo-account, owner, progress, assessment, library, cart or admin
 *   state and calls no network; the only shared rules it uses are pure (1B.9 categories, dates);
 * - app/parent loads parent modules only behind the literal production check, so a production build
 *   leaves them out and every /parent URL returns 404 (unless built with PC_PARENT_PROTOTYPE=1);
 * - the synthetic family loads only behind the literal PC_FIXTURES check, the reviewer scenarios only
 *   in development builds with fixtures.
 */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IMPORT_SPEC = /(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g;
const GUARD = 'process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"';
const REVIEWER_GUARD = 'process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"';

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const rel = (path: string) => relative(SRC, path).split("\\").join("/");
const PARENT_DIRS = ["components/parent/", "data/parent/", "app/parent/"];
const isParent = (path: string) => PARENT_DIRS.some((dir) => rel(path).startsWith(dir));
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const specs = (code: string) => [...code.matchAll(IMPORT_SPEC)].map((match) => match[1]!);
/** Imports that survive compilation (type-only imports are erased). */
const valueSpecs = (code: string) => [...code.matchAll(/^import\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/gm)].map((match) => match[1]!);

/**
 * Buying a Student Plan for a linked child (1D.3C, G25) reuses the student's plans journey, prices
 * and demo checkout parts, never a copy: the plans and their one price calculation (`planQuote`),
 * the boards, USD formatting, the checkout's choice parser, the shop add-ons it prices, the demo
 * reference, the demo outcomes, the plan summary and the plans configurator. None of them, nor
 * anything they load, reads learner, account, cart, library or owner state (see the check below).
 */
const PLAN_PURCHASE_MODULES = [
  "@/data/student-plans",
  "@/data/boards",
  "@/data/commerce",
  "@/lib/plan-checkout",
  "@/lib/plan-addons",
  "@/lib/demo-reference",
  "@/components/checkout/demo-payment",
  "@/components/checkout/plan-order-summary",
  "@/components/pricing/plan-configurator",
];

/** The stored values those modules name ("file: key"). */
const STORED_BY_PLAN_PURCHASE_MODULES: readonly string[] = ["context/board-provider.tsx: pc_recent_qualifications", "data/boards.ts: pc_selected_board"];

/** The modules a file loads when it runs: value imports, re-exports and dynamic imports (type-only ones are erased). */
const runtimeSpecs = (code: string) =>
  [...code.matchAll(/(?:^(?:import|export)\s+(?!type\b)[^;]*?from\s+|^import\s+|import\s*\(\s*)["']([^"']+)["']/gm)].map((match) => match[1]!);

/** The app's own module a specifier names, or null for a package or a stylesheet. */
function resolveModule(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(SRC, dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    try {
      if (statSync(candidate).isFile()) return rel(candidate);
    } catch {
      /* not this one */
    }
  }
  return null;
}

/** Every module of the app's own that a module loads when it runs, itself included. */
function loadsAtRuntime(start: string): string[] {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const path = queue.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    for (const spec of runtimeSpecs(read(path))) {
      const target = resolveModule(path, spec);
      if (target) queue.push(target);
    }
  }
  return [...seen].sort();
}

/** Where parent code may import from outside the parent folders: shell plumbing and pure rules only. */
const PARENT_MAY_IMPORT = [
  "@/components/parent/",
  "@/data/parent/",
  "@/lib/parent-paths",
  "@/lib/tab-store",
  "@/lib/calendar-date",
  "@/lib/progress/aggregate",
  "@/context/theme-provider",
  "@/components/header/theme-toggle",
  // The site's shared form fields (1D.3): presentation only (see the purity check below).
  "@/components/forms/fields",
  // The invitation a Student Plan checkout made (1D.3B, G25): stands in for the server that will send
  // it. It loads no account, learner or cart state (see the purity check below).
  "@/lib/guardian-invitation",
  // The relationship contract both portals share (Phase 1B.12B, approved 1B.12A §9.4): these two
  // exact modules, never the folder. Types, constants and pure rules only; they load no store
  // (guardian-links-boundary.test.ts checks them). The student's store and sample stay out of reach.
  "@/lib/guardian-links/contract",
  "@/lib/guardian-links/lifecycle",
  ...PLAN_PURCHASE_MODULES,
];

describe("guardian prototype isolation", () => {
  const all = files(SRC).filter((path) => !rel(path).startsWith("test/"));

  it("is loaded only from app/parent; public, learner and admin code never import it", () => {
    const problems: string[] = [];
    for (const path of all.filter((path) => !isParent(path))) {
      for (const spec of specs(readFileSync(path, "utf8"))) {
        if (/(^|\/)(components|data)\/parent(\/|$)/.test(spec) || /^\.{1,2}\/.*parent\//.test(spec)) problems.push(`${rel(path)} imports ${spec}`);
      }
    }
    expect(problems).toEqual([]);
    // The one shared helper is a path check.
    const importers = all.filter((path) => !isParent(path) && readFileSync(path, "utf8").includes("@/lib/parent-paths")).map(rel);
    expect(importers).toEqual(["components/site-chrome.tsx"]);
  });

  it("reads no learner, account, owner, progress, assessment, library, cart or admin state and calls no network", () => {
    const problems: string[] = [];
    const parent = all.filter((path) => rel(path).startsWith("components/parent/") || rel(path).startsWith("data/parent/"));
    expect(parent.length).toBeGreaterThanOrEqual(15);
    for (const path of parent) {
      const code = readFileSync(path, "utf8");
      for (const spec of specs(code)) {
        if (spec.startsWith("@/") && !PARENT_MAY_IMPORT.some((allowed) => spec === allowed.replace(/\/$/, "") || spec.startsWith(allowed))) problems.push(`${rel(path)} imports ${spec}`);
        if (spec.startsWith("@/") && !/^@\/(components|data)\/parent\//.test(spec) && /demo-state|lib\/owner|learner|admin|assessment|library|lib\/progress\/(?!aggregate$)|cart|account/.test(spec))
          problems.push(`${rel(path)} imports ${spec}`);
      }
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//.test(code)) problems.push(`${rel(path)} reaches the network`);
      // Its only storage key is its own preview.
      for (const [, key] of code.matchAll(/["'`](pc_[a-z0-9_]+)/g)) if (key !== "pc_parent_preview_v1") problems.push(`${rel(path)} names ${key}`);
    }
    expect(problems).toEqual([]);
  });

  it("uses the student's 1B.9 category rules from a pure module that loads no store", () => {
    // Value imports only (type imports are erased): the aggregate, its catalog and day helpers stay pure.
    expect(valueSpecs(read("lib/progress/aggregate.ts")).sort()).toEqual(["./catalog", "./days", "@/lib/calendar-date"]);
    expect(valueSpecs(read("lib/progress/catalog.ts"))).toEqual([]);
    expect(valueSpecs(read("lib/progress/days.ts"))).toEqual(["@/lib/calendar-date"]);
    expect(valueSpecs(read("lib/calendar-date.ts"))).toEqual([]);
    expect(read("components/parent/overview-model.ts")).toMatch(/import \{ CATEGORY_LABELS, CATEGORY_ORDER, categoryFor, MIN_QUESTIONS, percent, type Category \} from "@\/lib\/progress\/aggregate"/);
    // Reports derive from the same model, and load nothing beyond it (1D.5).
    expect(valueSpecs(read("components/parent/report-model.ts")).sort()).toEqual(["./overview-model", "@/lib/calendar-date"]);
  });

  it("loads parent modules in app/parent only behind the literal production check", () => {
    const problems: string[] = [];
    const routes = all.filter((path) => rel(path).startsWith("app/parent/"));
    expect(routes.map(rel)).toEqual(
      expect.arrayContaining([
        "app/parent/layout.tsx",
        "app/parent/page.tsx",
        "app/parent/children/page.tsx",
        "app/parent/children/[child]/page.tsx",
        "app/parent/children/[child]/progress/page.tsx",
        "app/parent/children/[child]/progress/[subject]/page.tsx",
        "app/parent/children/[child]/activity/page.tsx",
        "app/parent/children/[child]/results/page.tsx",
        "app/parent/children/[child]/results/[result]/page.tsx",
        "app/parent/children/[child]/reports/page.tsx",
        "app/parent/children/[child]/reports/[period]/page.tsx",
        "app/parent/children/[child]/plan/page.tsx",
        "app/parent/children/[child]/plan/buy/page.tsx",
        "app/parent/children/[child]/plan/checkout/page.tsx",
        "app/parent/notifications/page.tsx",
        "app/parent/settings/page.tsx",
        "app/parent/settings/profile/page.tsx",
        "app/parent/settings/security/page.tsx",
        "app/parent/settings/notifications/page.tsx",
        "app/parent/settings/privacy/page.tsx",
        "app/parent/[...rest]/page.tsx",
        "app/parent/not-found.tsx",
        "app/parent/error.tsx",
      ]),
    );
    for (const path of routes) {
      const code = readFileSync(path, "utf8");
      if (/from\s+["']@\/(components|data)\/parent/.test(code)) problems.push(`${rel(path)} imports parent code statically`);
      const dynamicImports = [...code.matchAll(/import\(\s*["']@\/(components|data)\/parent[^"']*["']\s*\)/g)];
      if (dynamicImports.length && !code.includes(GUARD)) problems.push(`${rel(path)} loads parent code without the production check`);
    }
    expect(problems).toEqual([]);
    const layout = read("app/parent/layout.tsx");
    expect(layout).toMatch(/if \(!ParentShell\) notFound\(\)/);
    expect(layout).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(read("lib/parent-paths.ts")).toContain(`export const PARENT_PROTOTYPE_BUILT = ${GUARD};`);
  });

  it("inlines the QA flag at build time only as 1 or 0", () => {
    const config = readFileSync(join(SRC, "../next.config.ts"), "utf8");
    expect(config).toMatch(/PC_PARENT_PROTOTYPE: process\.env\.PC_PARENT_PROTOTYPE === "1" \? "1" : "0"/);
  });

  it("loads the synthetic family only behind the fixture guard and the scenarios only in development with fixtures", () => {
    const importers = all.filter((path) => /parent\/sample-family/.test(readFileSync(path, "utf8")) && !rel(path).startsWith("data/parent/")).map(rel);
    expect(importers).toEqual(["components/parent/family.ts"]);
    expect(read("components/parent/family.ts")).toMatch(/if \(process\.env\.PC_FIXTURES === "1"\) \{\s*sample \?\?= import\("@\/data\/parent\/sample-family"\)/);
    const reviewerImporters = all.filter((path) => (isParent(path) && /\.\/reviewer-controls/.test(readFileSync(path, "utf8"))) || /parent\/reviewer-controls/.test(readFileSync(path, "utf8"))).map(rel);
    expect(reviewerImporters).toEqual(["components/parent/parent-shell.tsx"]);
    const shell = read("components/parent/parent-shell.tsx");
    expect(shell).toContain(`${REVIEWER_GUARD}\n    ? dynamic(() => import("./reviewer-controls")`);
    expect(shell).toMatch(/if \(process\.env\.NODE_ENV !== "production" && process\.env\.PC_FIXTURES === "1" && ReviewerControls\)/);
    // The saved preview is honoured only with fixtures.
    expect(read("components/parent/parent-context.tsx")).toMatch(/if \(process\.env\.PC_FIXTURES !== "1" \|\| !raw\) return DEFAULT_PREVIEW;/);
    // A finished build is checked for both.
    const bundleCheck = readFileSync(join(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.note));
    expect(bundleCheck).toContain('"Guardian scenarios (dev only)"');
    // The sample earlier weeks (1D.4) load only with the family, and a finished build is checked for them.
    const weekImporters = all.filter((path) => /parent\/sample-weeks|\.\/sample-weeks/.test(readFileSync(path, "utf8"))).map(rel);
    expect(weekImporters).toEqual(["data/parent/sample-family.ts"]);
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.weeksNote));
    const noor = SAMPLE_FAMILY.children.find((child) => child.name === "Noor")!;
    expect(bundleCheck).toContain(JSON.stringify(noor.id));
    // The sample results and their earlier attempts (1D.5) ship only with the family.
    const results = Object.values(SAMPLE_FAMILY.records).flatMap((record) => record?.results ?? []);
    expect(bundleCheck).toContain(JSON.stringify(results.find((result) => result.id === "rs-29f")!.id));
    expect(bundleCheck).toContain(JSON.stringify(results.find((result) => result.id === "rs-41a")!.assessment));
    expect(bundleCheck).toContain('"A result with marks still to self-mark: Aisha"');
    expect(read("components/parent/reviewer-controls.tsx")).toContain("A result with marks still to self-mark: Aisha");
    // The sample notification sources (1D.6): result updates, and the expired invitation to the sample guardian.
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.resultUpdates[0]!.id));
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.invitations.find((invitation) => invitation.state === "expired" && invitation.address === SAMPLE_FAMILY.guardian.address)!.token));
    expect(bundleCheck).toContain('"Children, with an invitation to you and an expired one"');
    expect(read("components/parent/reviewer-controls.tsx")).toContain("Children, with an invitation to you and an expired one");
  });

  it("uses the site's form fields, which load no store", () => {
    expect(valueSpecs(read("components/forms/fields.tsx")).sort()).toEqual(["@papacambridge/ui/select", "lucide-react", "react"]);
  });

  it("buys a Student Plan with the student's own plans, prices and checkout parts, which load no learner, account or cart state (1D.3C)", () => {
    const reached = [...new Set(PLAN_PURCHASE_MODULES.flatMap((spec) => loadsAtRuntime(resolveModule("components/parent/plans.ts", spec)!)))].sort();
    expect(reached).toEqual(expect.arrayContaining(["data/student-plans.ts", "lib/plan-checkout.ts", "components/pricing/plan-configurator.tsx"]));
    const problems: string[] = [];
    for (const path of reached) {
      if (/demo-state|lib\/owner|learner|admin|assessment|library|lib\/progress\/|cart|account|(components|data)\/parent\//.test(path)) problems.push(`loads ${path}`);
      const code = read(path);
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/.test(code)) problems.push(`${path} reaches the network`);
    }
    expect(problems).toEqual([]);
    // The one stored value among them is the site's board and level preference, which the parent's
    // fixed board and level never read or write (FixedPlanConfigurator takes both as props).
    const keys = new Set(reached.flatMap((path) => [...read(path).matchAll(/["'`](pc_[a-z0-9_]+)/g)].map(([, key]) => `${path}: ${key}`)));
    expect([...keys].sort()).toEqual(STORED_BY_PLAN_PURCHASE_MODULES);
    // The one price calculation: the parent's plan code prices nothing itself.
    for (const path of ["components/parent/plans.ts", "components/parent/plan-pricing.ts", "components/parent/child-plan.tsx", "components/parent/plan-checkout.tsx", "components/parent/plan-buy.tsx"]) {
      expect(read(path)).not.toMatch(/\bplanQuote\(|\bprice:\s*\d|\bamount:\s*\d|\btotal:\s*\d/);
    }
  });

  it("reads the checkout's invitations from a module that loads no account, learner or cart state", () => {
    const code = read("lib/guardian-invitation.ts");
    expect(valueSpecs(code).sort()).toEqual(["./tab-store", "@/data/commerce"]);
    expect([...code.matchAll(/["'`](pc_[a-z0-9_]+)/g)].map(([, key]) => key)).toEqual(["pc_guardian_invites_v1"]);
    expect(code).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|https?:\/\//);
    // The checkout loads it only after a successful demo payment, behind the prototype literal, so a
    // build without the prototype drops it; the confirmation loads its notice the same way. Every plan
    // order is reported, address or not, so each confirmation shows only its own invitation (1D.7).
    const checkout = read("components/checkout/checkout-flow.tsx");
    expect(checkout).not.toMatch(/^import [^;]*guardian-invitation/m);
    expect(checkout.match(/recordPurchase\(/g)).toHaveLength(1);
    expect(checkout).toMatch(/setPhase\("done"\);[\s\S]*recordPurchase\(/);
    expect(checkout).toMatch(
      /if \(process\.env\.NODE_ENV !== "production" \|\| process\.env\.PC_PARENT_PROTOTYPE === "1"\) \{[^}]*\};\s*void import\("@\/lib\/guardian-invitation"\)\.then\(\(module\) => module\.recordPurchase\(purchase\)\);/,
    );
    const confirmation = read("components/checkout/demo-confirmation.tsx");
    expect(confirmation).not.toMatch(/^import [^;]*guardian-invit/m);
    expect(confirmation).toContain(`process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"\n    ? dynamic(() => import("./guardian-invited")`);
  });

  it("simulates the student's side only in development builds with fixtures", () => {
    const importers = all.filter((path) => /["'](?:\.\/|@\/components\/parent\/)student-sim["']/.test(readFileSync(path, "utf8"))).map(rel).sort();
    // The two student-side simulations (1D.3A), the sample one-time codes (1D.3B) and the student
    // ending the link during a plan checkout (1D.3C).
    expect(importers).toEqual(["components/parent/child-access.tsx", "components/parent/children-page.tsx", "components/parent/code-step.tsx", "components/parent/plan-checkout.tsx"]);
    for (const path of importers) {
      const code = read(path);
      expect(code).toContain(`${REVIEWER_GUARD}\n    ? dynamic(() => import("./student-sim")`);
      expect(code).toMatch(/process\.env\.NODE_ENV !== "production" && process\.env\.PC_FIXTURES === "1" && (StudentSim|SampleSignInCodes) \?/);
    }
    const bundleCheck = readFileSync(join(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    expect(bundleCheck).toContain('"Simulate the student’s side"');
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.codes[0]!.code));
    expect(bundleCheck).toContain(JSON.stringify(SAMPLE_FAMILY.guardianPurchases[0]!.ref));
  });

  it("serves Progress, one subject and Activity from their own routes, each behind the production check (1D.4)", () => {
    for (const [path, component] of [
      ["app/parent/children/[child]/progress/page.tsx", "ChildProgress"],
      ["app/parent/children/[child]/progress/[subject]/page.tsx", "SubjectProgress"],
      ["app/parent/children/[child]/activity/page.tsx", "ChildActivity"],
    ] as const) {
      const code = read(path);
      expect(code).toContain(`${GUARD}\n    ? dynamic(() => import("@/components/parent/`);
      expect(code).toContain(`module.${component}`);
      expect(code).toMatch(/if \(!\w+\) notFound\(\)/);
    }
  });

  it("serves Results, one result, Reports and one report from their own routes, each behind the production check (1D.5)", () => {
    for (const [path, module, component] of [
      ["app/parent/children/[child]/results/page.tsx", "child-results", "ChildResults"],
      ["app/parent/children/[child]/results/[result]/page.tsx", "child-results", "ResultDetail"],
      ["app/parent/children/[child]/reports/page.tsx", "child-reports", "ChildReports"],
      ["app/parent/children/[child]/reports/[period]/page.tsx", "child-reports", "PeriodReportPage"],
    ] as const) {
      const code = read(path);
      expect(code).toContain(`${GUARD}\n    ? dynamic(() => import("@/components/parent/${module}").then((module) => module.${component}))`);
      expect(code).toMatch(/if \(!\w+\) notFound\(\)/);
    }
  });

  it("serves Notifications and each Settings page from its own route, behind the production check (1D.6)", () => {
    for (const [path, module, component] of [
      ["app/parent/notifications/page.tsx", "notifications-page", "NotificationsPage"],
      ["app/parent/settings/page.tsx", "guardian-settings", "SettingsOverview"],
      ["app/parent/settings/profile/page.tsx", "guardian-settings", "ProfileSettings"],
      ["app/parent/settings/security/page.tsx", "guardian-settings", "EmailSettings"],
      ["app/parent/settings/notifications/page.tsx", "guardian-settings", "NotificationSettings"],
      ["app/parent/settings/privacy/page.tsx", "guardian-settings", "PrivacySettings"],
    ] as const) {
      const code = read(path);
      expect(code).toContain(`${GUARD}\n    ? dynamic(() => import("@/components/parent/${module}").then((module) => module.${component}))`);
      expect(code).toMatch(/if \(!\w+\) notFound\(\)/);
    }
  });

  it("has no planned destination left anywhere: the nav config, a placeholder page or its copy (1D.5, 1D.6)", async () => {
    const config = await import("@/components/parent/nav-config");
    expect(Object.keys(config)).not.toContain("PLANNED_SECTION_IDS");
    expect(JSON.stringify([config.CHILD_SECTIONS, config.ACCOUNT_DESTINATIONS])).not.toMatch(/planned/i);
    const parentFiles = all.filter(isParent).map(rel);
    expect(parentFiles).not.toContain("components/parent/planned-page.tsx");
    expect(parentFiles.filter((path) => /Planned ·|PlannedTag|PlannedAccountPage/.test(read(path)))).toEqual([]);
    // An unknown section falls to app/parent/[...rest], the portal's own "page not found".
    expect(all.map(rel)).not.toContain("app/parent/children/[child]/[section]/page.tsx");
  });
});

describe("the synthetic family", () => {
  it("uses opaque link ids, never a student's name or email", () => {
    for (const child of SAMPLE_FAMILY.children) {
      expect(child.id).toMatch(/^lk-[0-9a-f]{8}$/);
      expect(child.id.toLowerCase()).not.toContain(child.name.toLowerCase());
    }
    expect(SAMPLE_FAMILY.pending.address).toMatch(/@example\.com$/);
  });

  it("holds only what the approved matrix shares: no answers, notes, AI, study plan, the student's purchases, times or durations", () => {
    const keys = new Set<string>();
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          keys.add(key);
          walk(inner);
        }
      } else if (typeof value === "string") strings.push(value);
    };
    // The Student Plans held and the guardian's own purchases (1D.3C, G25) are checked on their own below.
    const { plans, guardianPurchases, ...shared } = SAMPLE_FAMILY;
    walk(shared);
    const forbidden = ["answers", "answer", "working", "notes", "annotations", "conversation", "assistant", "estimate", "aiEstimate", "plan", "tasks", "mistakes", "orders", "purchases", "email", "time", "at", "minutes", "duration", "online", "lastSeen", "grade", "predicted"];
    expect(forbidden.filter((key) => keys.has(key))).toEqual([]);
    // Days only, never a time of day.
    expect(strings.filter((text) => /\b\d{1,2}:\d{2}\b|T\d{2}:/.test(text))).toEqual([]);
    expect(SAMPLE_FAMILY.note).toMatch(/made up/);

    // A plan a child holds: which plan, subject and access, never who paid or what it cost (1D.1 §5).
    const childIds = new Set(SAMPLE_FAMILY.children.map((child) => child.id));
    for (const [linkId, held] of Object.entries(plans)) {
      expect(childIds.has(linkId)).toBe(true);
      for (const plan of held) {
        expect(Object.keys(plan).filter((key) => !["id", "planId", "subject", "subjectId", "status", "accessUntil", "purchaseRef"].includes(key))).toEqual([]);
        expect(plan.accessUntil ?? "").not.toMatch(/T\d{2}:/);
      }
    }
    // A guardian's own purchase: their address, the child it was for, the day, and the plan
    // checkout's own keys, so its lines and total come from `planQuote`, never a typed amount. What the
    // plan includes is worked out from the subject, zone and answers, never stored (17 Dec 2026).
    for (const purchase of guardianPurchases) {
      expect(Object.keys(purchase).sort()).toEqual(["choice", "day", "linkId", "purchaser", "receiptEmail", "ref"]);
      expect(purchase.purchaser).toMatch(/@example\.com$/);
      expect(childIds.has(purchase.linkId)).toBe(true);
      expect(Object.keys(purchase.choice).filter((key) => !["board", "level", "plan", "zone", "subject", "answers", "variants", "products"].includes(key))).toEqual([]);
    }
  });
});
