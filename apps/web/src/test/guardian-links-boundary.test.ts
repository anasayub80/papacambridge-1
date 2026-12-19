import { PREVIEW_STORAGE } from "@/data/legal";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * The student's side of Parents and guardians (Phase 1B.12B, approved 1B.12A §9.1 and §9.4):
 * - one shared contract and one pure lifecycle, which load no store, read no browser state and call
 *   no network; the guardian portal may import these two modules and nothing else of the folder;
 * - the student's store has one key and reads only the contract and the lifecycle;
 * - the student sample loads only through lib/guardian-links/sample.ts, behind the literal fixtures check;
 * - student code never imports guardian portal modules or fixtures, and the guardian portal never
 *   imports the student's store, sample or screens;
 * - the routes and every entry point load the section only behind the Parent / Guardian prototype's
 *   literal check, and "Simulate the guardian's side" only behind the stricter reviewer check;
 * - the fixtures bundle check looks for the student sample and the reviewer controls.
 */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = 'process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"';
const REVIEWER_GUARD = 'process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"';
const IMPORT_SPEC = /(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g;

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const rel = (path: string) => relative(SRC, path).split("\\").join("/");
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const specs = (code: string) => [...code.matchAll(IMPORT_SPEC)].map((match) => match[1]!);
/** Imports that survive compilation (type-only imports are erased). */
const valueSpecs = (code: string) => [...code.matchAll(/^import\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/gm)].map((match) => match[1]!);
const ALL = files(SRC).filter((path) => !rel(path).startsWith("test/"));

const STUDENT_DIRS = ["lib/guardian-links/", "data/guardian-links/", "components/account/guardians/", "app/learn/(guardians)/"];
const isStudentSide = (path: string) => STUDENT_DIRS.some((dir) => rel(path).startsWith(dir));
const PARENT_DIRS = ["components/parent/", "data/parent/", "app/parent/"];
const isParent = (path: string) => PARENT_DIRS.some((dir) => rel(path).startsWith(dir));

const GROUP_FILES = ["app/learn/(guardians)/settings/guardians/layout.tsx", "app/learn/(guardians)/settings/guardians/loading.tsx"];
const ROUTES = [
  "app/learn/(guardians)/settings/guardians/page.tsx",
  "app/learn/(guardians)/settings/guardians/link/page.tsx",
  "app/learn/(guardians)/settings/guardians/requests/[request]/page.tsx",
  "app/learn/(guardians)/settings/guardians/[guardian]/page.tsx",
];

describe("the shared relationship contract (1B.12A §9.1)", () => {
  it("keeps the contract to types and constants, and the lifecycle to pure rules", () => {
    expect(valueSpecs(read("lib/guardian-links/contract.ts"))).toEqual([]);
    expect(valueSpecs(read("lib/guardian-links/lifecycle.ts")).sort()).toEqual(["./contract", "@/lib/calendar-date"]);
    expect(valueSpecs(read("lib/calendar-date.ts"))).toEqual([]);
    for (const path of ["lib/guardian-links/contract.ts", "lib/guardian-links/lifecycle.ts"]) {
      const code = read(path);
      expect(code, path).not.toMatch(/sessionStorage|localStorage|\bwindow\b|\bdocument\b|\bfetch\s*\(|XMLHttpRequest|https?:\/\/|["'`]pc_|"use client"|from "react"/);
    }
  });

  it("gives the student's store one key, and nothing but the tab store, the contract and the lifecycle", () => {
    const store = read("lib/guardian-links/student-store.ts");
    expect(valueSpecs(store).sort()).toEqual(["./contract", "./lifecycle", "@/lib/tab-store"]);
    expect([...store.matchAll(/["'`](pc_[a-z0-9_]+)/g)].map((match) => match[1])).toEqual(["pc_guardian_links_v1"]);
    expect(PREVIEW_STORAGE.find((entry) => entry.key === "pc_guardian_links_v1")).toMatchObject({ where: "Session storage" });
    // The student side names no other stored key of its own.
    for (const path of ALL.filter(isStudentSide)) {
      for (const [, key] of read(rel(path)).matchAll(/["'`](pc_[a-z0-9_]+)/g)) expect(key, rel(path)).toBe("pc_guardian_links_v1");
    }
  });

  it("loads the student sample only through sample.ts, behind the literal fixtures check", () => {
    const importers = ALL.filter((path) => specs(readFileSync(path, "utf8")).some((spec) => spec.includes("data/guardian-links"))).map(rel);
    expect(importers).toEqual(["lib/guardian-links/sample.ts"]);
    const loader = read("lib/guardian-links/sample.ts");
    expect(valueSpecs(loader)).toEqual([]);
    expect(loader).toMatch(/if \(process\.env\.PC_FIXTURES === "1"\) \{\s*sample \?\?= import\("@\/data\/guardian-links\/student-sample"\)/);
    // The fixture itself is marked synthetic and loads only shared rules.
    const fixture = read("data/guardian-links/student-sample.ts");
    expect(fixture).toMatch(/SYNTHETIC FIXTURE/);
    expect(valueSpecs(fixture).sort()).toEqual(["@/lib/calendar-date", "@/lib/guardian-links/contract", "@/lib/guardian-links/lifecycle"]);
  });
});

describe("portal isolation (1B.12A §9.4)", () => {
  it("lets the guardian portal import the contract and the lifecycle, and nothing else of the student side", () => {
    const problems: string[] = [];
    for (const path of ALL.filter(isParent)) {
      for (const spec of specs(readFileSync(path, "utf8"))) {
        if (/guardian-links|account\/guardians|learn\/\(shell\)\/settings\/guardians/.test(spec) && spec !== "@/lib/guardian-links/contract" && spec !== "@/lib/guardian-links/lifecycle")
          problems.push(`${rel(path)} imports ${spec}`);
      }
    }
    expect(problems).toEqual([]);
    // The parent side's re-exports: the model's types, and two modules' constants.
    expect(read("data/parent/model.ts")).toMatch(/import type \{ LinkEventKind, RelationshipLabel, ShareCategory \} from "@\/lib\/guardian-links\/contract";/);
    expect(valueSpecs(read("components/parent/links.ts"))).toContain("@/lib/guardian-links/contract");
    expect(valueSpecs(read("components/parent/accounts.ts"))).toContain("@/lib/guardian-links/contract");
  });

  it("never lets student code import guardian portal modules or fixtures", () => {
    const problems: string[] = [];
    for (const path of ALL.filter((path) => !isParent(path))) {
      for (const spec of specs(readFileSync(path, "utf8"))) {
        if (/(^|\/)(components|data)\/parent(\/|$)|parent-context|sample-family/.test(spec)) problems.push(`${rel(path)} imports ${spec}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("keeps the student side off the network and out of other people's records", () => {
    const side = ALL.filter(isStudentSide);
    expect(side.length).toBeGreaterThanOrEqual(16);
    for (const path of side) {
      const code = read(rel(path));
      expect(code, rel(path)).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//);
      // Learner state it may read: the signed-in learner (owner, name, sample or not), nothing else.
      for (const spec of specs(code)) expect(spec, rel(path)).not.toMatch(/lib\/progress|assessment|library|cart|admin|demo-state|mcq|learning\/records/);
    }
  });
});

describe("guards (1B.12A §9.4)", () => {
  it("serves the four routes only with the Parent / Guardian prototype, loading their screens behind the literal check", () => {
    const found = ALL.filter((path) => rel(path).startsWith("app/learn/(guardians)/")).map(rel).sort();
    expect(found).toEqual([...ROUTES, ...GROUP_FILES].sort());
    // Nothing of the section stays inside (shell), whose loading boundary would turn a 404 into a 200.
    expect(ALL.filter((path) => rel(path).startsWith("app/learn/(shell)/settings/guardians")).map(rel)).toEqual([]);
    for (const path of ROUTES) {
      const code = read(path);
      expect(code, path).not.toMatch(/from\s+["']@\/components\/account\/guardians/);
      expect(code, path).toMatch(new RegExp(`${GUARD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\?\\s*dynamic\\(\\(\\) => import\\("@/components/account/guardians/`));
      expect(code, path).toMatch(/if \(!\w+\) notFound\(\);/);
      expect(code, path).toMatch(/NOT_FOUND_METADATA/);
    }
  });

  it("answers 404 from the route group's layout, outside the shell's loading boundary, in builds without the prototype", () => {
    const layout = read("app/learn/(guardians)/settings/guardians/layout.tsx");
    expect(layout).toContain(`const BUILT = ${GUARD};`);
    expect(layout).toMatch(/if \(!BUILT\) notFound\(\);/);
    expect(layout).toMatch(/BUILT \? \{\} : NOT_FOUND_METADATA/);
    // The same shell and settings column as (shell)/settings, and no screen of the section.
    expect(specs(layout).sort()).toEqual(["@/components/account/account-layout", "@/components/learner/learner-shell", "@/lib/not-found-metadata", "next", "next/navigation", "react"]);
    expect(layout).toContain('import "../../../account.css";');
    expect(read("app/learn/(shell)/settings/layout.tsx")).toContain("<AccountLayout>{children}</AccountLayout>");
    expect(read("app/learn/(shell)/layout.tsx")).toContain("<LearnerShell>{children}</LearnerShell>");
    // No loading boundary sits between /learn and the group's layout.
    expect(ALL.filter((path) => /^app\/learn\/\(guardians\)\/(settings\/)?[^/]+\.tsx$/.test(rel(path)))).toEqual([]);
  });

  it("loads the section's screens and entry points from outside its folder only dynamically, behind the literal check", () => {
    const problems: string[] = [];
    const importers: string[] = [];
    for (const path of ALL.filter((path) => !rel(path).startsWith("components/account/guardians/"))) {
      const code = readFileSync(path, "utf8");
      if (!specs(code).some((spec) => /account\/guardians|\.\/guardians\//.test(spec))) continue;
      importers.push(rel(path));
      if (/from\s+["'](@\/components\/account|\.)\/guardians\//.test(code)) problems.push(`${rel(path)} imports it statically`);
      if (!code.includes(GUARD)) problems.push(`${rel(path)} loads it without the literal check`);
    }
    expect(problems).toEqual([]);
    expect(importers.sort()).toEqual([...ROUTES, "components/account/overview.tsx", "components/learner/home-dashboard.tsx"].sort());
  });

  it("names the section in shared code only behind the literal check", () => {
    for (const [path, text] of [
      ["components/account/account-nav.ts", '"Parents and guardians"'],
      ["components/account/privacy.tsx", '"Parents and guardians"'],
      ["components/account/overview.tsx", "<GuardiansRow />"],
      ["components/learner/home-dashboard.tsx", "<GuardianRequestNotice />"],
      // The storage notice lists the student side's key, and the invitation's new wording, only in those builds.
      ["data/legal.ts", '"pc_guardian_links_v1"'],
      ["data/legal.ts", " and whether it was cancelled"],
    ] as const) {
      const code = read(path);
      const at = code.indexOf(text);
      expect(at, path).toBeGreaterThan(0);
      expect(code.indexOf(text, at + 1), `${path}: once`).toBe(-1);
      // The prototype's literal check sits just before it.
      const guard = code.lastIndexOf(GUARD, at);
      expect(guard, path).toBeGreaterThan(-1);
      expect(at - guard, path).toBeLessThan(260);
    }
    // The checkout confirmation's link sits in the invitation notice, which loads only behind the same check (1D.3B).
    expect(read("components/checkout/demo-confirmation.tsx")).toMatch(new RegExp(`${GUARD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\?\\s*dynamic\\(\\(\\) => import\\("\\./guardian-invited"\\)`));
  });

  it("loads 'Simulate the guardian's side' only behind the stricter reviewer check, from one place", () => {
    const importers = ALL.filter((path) => specs(readFileSync(path, "utf8")).some((spec) => /guardian-sim$/.test(spec))).map(rel);
    expect(importers).toEqual(["components/account/guardians/parts.tsx"]);
    const parts = read("components/account/guardians/parts.tsx");
    expect(parts).toContain(`${REVIEWER_GUARD}\n    ? dynamic(() => import("./guardian-sim")`);
    expect(parts).toMatch(/return process\.env\.NODE_ENV !== "production" && process\.env\.PC_FIXTURES === "1" && GuardianSim \? <GuardianSim/);
    // The simulation never takes the looser prototype check.
    expect(read("components/account/guardians/guardian-sim.tsx")).not.toContain(GUARD);
  });

  it("has the fixtures bundle check look for the student sample and the reviewer controls", () => {
    const script = readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    const fixture = read("data/guardian-links/student-sample.ts");
    for (const marker of ["Synthetic student-side guardian fixture: names, addresses, codes and links are made up.", "Rosa Calder", "rq-a41c7e", "iv-s6e1a40c2d", "H4RT8NVE"]) {
      expect(script).toContain(`"${marker}"`);
      expect(fixture).toContain(marker);
    }
    expect(script).toContain('"Simulate the guardian’s side"');
    expect(read("components/account/guardians/guardian-sim.tsx")).toContain("Simulate the guardian&rsquo;s side");
  });
});
