import nextConfig from "../../next.config";
import { navMenus } from "@/components/header/nav-data";
import { getBoardBySlug } from "@/data/boards";
import { FEATURE_RULES } from "@/data/learner-access";
import { getProduct } from "@/data/products";
import { COMPARISON, FREE_DETAILS } from "@/data/pro";
import { TOPIC_RESOURCES } from "@/data/topic-resources";
import { FREE_METERS, freeLimit } from "@/lib/access/free-limits";
import { previewRedirect } from "@/lib/preview-redirects";
import { BROWSE_RESOURCES, routes } from "@/lib/routes";
import { topicalPapersHref } from "@/lib/topical-papers";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Owner, 18 Dec 2026: "topical past paper opening this free resouce page remove it we only have this
 * premium books", then "All of it". Topical Past Papers are sold only as the product: no free topical
 * papers pages, links, allowance or "free" wording; old addresses open the products.
 */

const SRC = resolve(import.meta.dirname, "..");
const APP = join(SRC, "app/boards/[board]");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "test" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("no free topical papers pages", () => {
  it("has no board, level, subject or topic page", () => {
    expect(existsSync(join(APP, "topical-papers"))).toBe(false);
    expect(existsSync(join(APP, "[qualification]/topical-papers"))).toBe(false);
    expect(existsSync(join(APP, "[qualification]/[subject]/topical-papers"))).toBe(false);
    expect(BROWSE_RESOURCES).toEqual(["past-papers", "syllabuses"]);
    expect(Object.keys(routes)).not.toContain("topical");
    expect(Object.keys(routes)).not.toContain("topic");
    expect(Object.keys(routes)).not.toContain("boardTopical");
  });

  it("sends the old addresses to the Topical Past Papers products, reversibly", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toEqual([
      { source: "/boards/:board/topical-papers", destination: "/products?type=topical-papers&board=:board", permanent: false },
      {
        source: "/boards/:board/:qualification/topical-papers",
        destination: "/products?type=topical-papers&board=:board&qualification=:qualification",
        permanent: false,
      },
      {
        source: "/boards/:board/:qualification/:subject/topical-papers/:topic*",
        destination: "/products/:board-:qualification-:subject-topical-papers",
        permanent: false,
      },
    ]);
    // The subject address's product exists for the sample subjects it used to serve.
    for (const subject of ["mathematics-0580", "physics-0625"]) expect(getProduct(`caie-igcse-${subject}-topical-papers`), subject).toBeDefined();
    expect(previewRedirect(["boards", "caie", "igcse", "physics-0625", "topical-papers"])).toBe("/products/caie-igcse-physics-0625-topical-papers");
  });
});

describe("Topical Past Papers links open the products", () => {
  it("in the Past Papers menu, with or without a board", () => {
    const item = (board: Parameters<typeof navMenus>[0]) =>
      navMenus(board)[0]!.groups.flatMap((group) => group.items).find((entry) => entry.label === "Topical Past Papers")!;
    expect(item(getBoardBySlug("caie")).href).toBe("/products?type=topical-papers&board=caie");
    expect(item(null).href).toBe("/products?type=topical-papers");
  });

  it("for a subject, a level or a board", () => {
    expect(topicalPapersHref("caie", "igcse", "mathematics-0580")).toBe("/products/caie-igcse-mathematics-0580-topical-papers");
    expect(topicalPapersHref("caie", "igcse", "not-a-subject")).toBe("/products?type=topical-papers&board=caie&qualification=igcse");
    expect(topicalPapersHref("caie", "igcse")).toBe("/products?type=topical-papers&board=caie&qualification=igcse");
    expect(topicalPapersHref("caie")).toBe("/products?type=topical-papers&board=caie");
  });

  it("and nothing in the site links a free topical papers page or calls topical papers free", () => {
    const offenders = sourceFiles(SRC).flatMap((file) => {
      const text = readFileSync(file, "utf8");
      // A path segment, not the link helper's own module ("@/lib/topical-papers", "./topical-papers").
      return [/(?<!lib|\.)\/topical-papers\b/, /routes\.(topical|topic|boardTopical)\b/, /topical past papers (are|stay) free|topical past papers \(free/i]
        .filter((pattern) => pattern.test(text))
        .map((pattern) => `${file.slice(SRC.length)} ${pattern}`);
    });
    expect(offenders).toEqual([]);
  });
});

describe("nothing free about topical papers", () => {
  it("counts nothing and has no free rule, Pro row or topic resource", () => {
    expect(FREE_METERS["topical-papers"].counts).toBeNull();
    expect(freeLimit("topical-papers")).toBeNull();
    expect(Object.keys(FEATURE_RULES)).not.toContain("topical-papers");
    expect(COMPARISON.flatMap((group) => group.rows.map((row) => row.id))).not.toContain("topical-papers");
    expect(Object.keys(FREE_DETAILS)).not.toContain("topical-papers");
    expect(TOPIC_RESOURCES.map((def) => def.kind)).not.toContain("topical-papers");
  });
});
