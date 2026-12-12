import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * Keeps the admin prototype (Phase 1C.1) isolated (owner decision D2, 12 Dec 2026):
 * - public and learner code never load admin modules (only the path check in lib/admin-paths.ts);
 * - admin code reads no learner, demo-account, cart, owner or entitlement state, and calls no network;
 * - app/admin loads admin modules only behind the literal production check, so a production build
 *   leaves them out and /admin returns 404 (unless built with PC_ADMIN_PROTOTYPE=1 for local QA).
 */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IMPORT_SPEC = /(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g;
const GUARD = 'process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"';

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const rel = (path: string) => relative(SRC, path).split("\\").join("/");
const ADMIN_DIRS = ["components/admin/", "data/admin/", "app/admin/"];
const isAdmin = (path: string) => ADMIN_DIRS.some((dir) => rel(path).startsWith(dir));
const specs = (path: string) => [...readFileSync(path, "utf8").matchAll(IMPORT_SPEC)].map((match) => match[1]!);

/** Where admin code may import from outside the admin folders: shared shell plumbing only. */
const ADMIN_MAY_IMPORT = ["@/components/admin/", "@/data/admin/", "@/lib/admin-paths", "@/lib/url-state", "@/lib/tab-store", "@/context/search-provider", "@/components/header/theme-toggle"];

describe("admin prototype isolation", () => {
  const all = files(SRC).filter((path) => !rel(path).startsWith("test/"));

  it("is loaded only from app/admin", () => {
    const problems: string[] = [];
    for (const path of all.filter((path) => !isAdmin(path))) {
      for (const spec of specs(path)) {
        if (/(^|\/)(components|data)\/admin(\/|$)/.test(spec) || /^\.{1,2}\/.*admin\//.test(spec)) problems.push(`${rel(path)} imports ${spec}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("reads no learner, account, cart or entitlement state and calls no network", () => {
    const problems: string[] = [];
    const admin = all.filter((path) => rel(path).startsWith("components/admin/") || rel(path).startsWith("data/admin/"));
    expect(admin.length).toBeGreaterThan(15);
    for (const path of admin) {
      for (const spec of specs(path)) {
        if (spec.startsWith("@/") && !ADMIN_MAY_IMPORT.some((allowed) => spec === allowed.replace(/\/$/, "") || spec.startsWith(allowed))) problems.push(`${rel(path)} imports ${spec}`);
      }
      const code = readFileSync(path, "utf8");
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//.test(code)) problems.push(`${rel(path)} reaches the network`);
      if (/pc_demo_|pc_cart|pc_owner|pc_learner|pc_account/.test(code)) problems.push(`${rel(path)} names a learner store`);
    }
    expect(problems).toEqual([]);
  });

  it("loads admin modules in app/admin only behind the literal production check", () => {
    const problems: string[] = [];
    const routes = all.filter((path) => rel(path).startsWith("app/admin/"));
    expect(routes.map(rel)).toEqual(expect.arrayContaining(["app/admin/layout.tsx", "app/admin/page.tsx", "app/admin/review/page.tsx", "app/admin/[module]/page.tsx"]));
    for (const path of routes) {
      const code = readFileSync(path, "utf8");
      if (/from\s+["']@\/(components|data)\/admin/.test(code)) problems.push(`${rel(path)} imports admin code statically`);
      const dynamicImports = [...code.matchAll(/import\(\s*["']@\/(components|data)\/admin[^"']*["']\s*\)/g)];
      if (dynamicImports.length && !code.includes(GUARD)) problems.push(`${rel(path)} loads admin code without the production check`);
    }
    expect(problems).toEqual([]);
    const layout = readFileSync(join(SRC, "app/admin/layout.tsx"), "utf8");
    expect(layout).toMatch(/if \(!AdminShell\) notFound\(\)/);
    expect(layout).toMatch(/robots: \{ index: false, follow: false \}/);
  });

  it("inlines the QA flag at build time only as 1 or 0", () => {
    const config = readFileSync(join(SRC, "../next.config.ts"), "utf8");
    expect(config).toMatch(/PC_ADMIN_PROTOTYPE: process\.env\.PC_ADMIN_PROTOTYPE === "1" \? "1" : "0"/);
  });
});
