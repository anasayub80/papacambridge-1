/**
 * The feature registry (owner brief "Feature Landing Pages and Navigation System", 19 Dec 2026,
 * `qa/briefs/feature-landing-pages-brief.md`): one entry per approved feature, whose access, plans
 * and tool links are READ from the existing sources (FEATURE_RULES, the Student Plans' benefits, the
 * comparison rows' pages, the Free Features entries) and never restated. These tests hold it to them.
 */
import { navMenus, publicSection } from "@/components/header/nav-data";
import { getBoardBySlug } from "@/data/boards";
import {
  FEATURES,
  FEATURE_CATEGORIES,
  feature,
  featureAccess,
  featurePagePath,
  featureSitemapEntries,
  featureToolHref,
  liveFeatureBySlug,
  liveFeatures,
  plansHref,
  plansIncluding,
  type FeatureId,
} from "@/data/features/registry";
import { FEATURE_RULES } from "@/data/learner-access";
import { planComparison } from "@/data/plan-comparison";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { SITE_URL } from "@/lib/site-url";
import sitemap from "@/app/sitemap";
import { featurePageContent } from "@/data/features/page-content";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The brief's list, in its order, and Enhanced AI Usage: the Plus plan shows it, and the owner keeps what the plans show (19 Dec 2026).
const BRIEF_FEATURES: readonly FeatureId[] = [
  "flashcards",
  "mcq-solver",
  "basic-annotation",
  "full-featured-annotation",
  "write-papers-online",
  "mark-my-answers",
  "track-your-progress",
  "study-assistant",
  "ai-instructor",
  "parent-guardian-dashboard",
  "ad-free",
  "enhanced-ai-usage",
  "higher-ai-usage",
  "ultra-ai-reasoning",
  "near-unlimited-ai-usage",
];

const benefitNamed = (name: string) => STUDENT_PLAN_TIERS.flatMap((tier) => tier.features).find((item) => item.name === name);

describe("the feature registry", () => {
  it("lists every feature of the owner's brief once, with unique names and addresses", () => {
    expect(FEATURES.map((entry) => entry.id)).toEqual(BRIEF_FEATURES);
    expect(new Set(FEATURES.map((entry) => entry.name)).size).toBe(FEATURES.length);
    expect(new Set(FEATURES.map((entry) => entry.slug)).size).toBe(FEATURES.length);
    // `/features/free` and `/features/premium` are the overview pages' addresses (brief, Phase 3).
    for (const entry of FEATURES) expect(entry.slug).not.toMatch(/^(free|premium)$/);
    for (const entry of FEATURES) expect(FEATURE_CATEGORIES.map((category) => category.id)).toContain(entry.category);
  });

  it("keeps one entry per feature: Advanced Annotation is Full Featured Annotation, Flash Reveal is in MCQ Solver", () => {
    expect(feature("full-featured-annotation").aliases).toContain("Advanced Annotation");
    expect(feature("mcq-solver").aliases).toContain("Flash Reveal");
    expect(FEATURES.filter((entry) => /annotation/i.test(entry.name)).map((entry) => entry.name)).toEqual(["Basic Annotation", "Full Featured Annotation"]);
    expect(FEATURES.some((entry) => /flash reveal/i.test(entry.name))).toBe(false);
  });

  it("names each plan benefit as the plans do, with the plans' own line and icon", () => {
    for (const entry of FEATURES) {
      if (!entry.access.benefit) continue;
      const benefit = benefitNamed(entry.access.benefit);
      expect(benefit, entry.id).toBeDefined();
      expect(entry.name).toBe(entry.access.benefit);
      expect(entry.summary).toBe(benefit!.detail);
      expect(entry.icon).toBe(benefit!.icon);
    }
  });

  it("reads free from FEATURE_RULES and premium from the plans, deciding nothing itself", () => {
    for (const entry of FEATURES) {
      for (const key of entry.access.free ?? []) expect(FEATURE_RULES[key], `${entry.id}: ${key}`).toBeDefined();
      const access = featureAccess(entry);
      const free = (entry.access.free ?? []).length > 0 && entry.access.free!.every((key) => FEATURE_RULES[key].tier === "free");
      expect(access.tier, entry.id).toBe(free ? "free" : access.plans.length ? "premium" : "undecided");
    }
    expect(featureAccess(feature("mcq-solver"))).toMatchObject({ tier: "free", everyPlan: true, ownerDecided: true });
    expect(featureAccess(feature("flashcards")).tier).toBe("free");
    expect(featureAccess(feature("basic-annotation")).tier).toBe("free");
    // Owner, 19 Dec 2026: Track Your Progress is premium (a plan benefit), and its rule says so; Flashcards are free.
    expect(featureAccess(feature("track-your-progress")).tier).toBe("premium");
    expect(FEATURE_RULES.progress).toMatchObject({ tier: "pro", basis: "owner" });
    expect(FEATURE_RULES.flashcards).toMatchObject({ tier: "free", basis: "owner" });
    expect(featureAccess(feature("flashcards")).ownerDecided).toBe(true);
    const premium = FEATURES.filter((entry) => featureAccess(entry).tier === "premium").map((entry) => entry.id);
    expect(premium).toEqual(BRIEF_FEATURES.filter((id) => !["flashcards", "mcq-solver", "basic-annotation"].includes(id)));
  });

  it("names the same plans as the plan cards and the comparison table", () => {
    const rows = new Map(planComparison().categories.flatMap((category) => category.rows).map((row) => [row.name, row]));
    for (const entry of FEATURES) {
      const plans = featureAccess(entry).plans.map((plan) => plan.id);
      expect(plans).toEqual(plansIncluding(entry.access.benefit).map((plan) => plan.id));
      if (!entry.access.benefit) continue;
      const row = rows.get(entry.access.benefit)!;
      expect(plans, entry.id).toEqual(STUDENT_PLAN_TIERS.filter((tier) => row.cells[tier.id].kind === "included").map((tier) => tier.id));
    }
    expect(featureAccess(feature("ai-instructor")).plans.map((plan) => plan.name)).toEqual(["Pro", "Ultra"]);
    expect(featureAccess(feature("ultra-ai-reasoning")).plans.map((plan) => plan.name)).toEqual(["Ultra"]);
    expect(featureAccess(feature("enhanced-ai-usage")).plans.map((plan) => plan.name)).toEqual(["Plus", "Pro", "Ultra"]);
  });

  it("opens each Features menu item's landing page once it is live, and the tool until then, on the chosen board", () => {
    for (const board of [getBoardBySlug("caie"), getBoardBySlug("edexcel"), null]) {
      const menu = navMenus(board).find((item) => item.id === "features")!;
      const items = menu.groups.flatMap((group) => group.items);
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        const entry = FEATURES.find((candidate) => candidate.name === item.label);
        expect(entry, item.label).toBeDefined();
        expect(item.href, item.label).toBe(featurePagePath(entry!.id) ?? featureToolHref(entry!.id, board?.slug ?? null));
      }
      // The brief: a feature menu item opens its explanation page, not the tool.
      expect(items.find((item) => item.label === "MCQ Solver")!.href).toBe("/features/mcq-solver");
    }
    expect(publicSection("/features/mcq-solver")).toBe("features");
    expect(featureToolHref("mcq-solver", "caie")).toBe("/mcq?board=caie");
    expect(featureToolHref("mcq-solver", null)).toBe("/mcq");
    expect(featureToolHref("track-your-progress", "caie")).toBe("/learn/progress");
    expect(featureToolHref("write-papers-online", "caie")).toBe("/boards/caie/past-papers");
    // Nothing built to open: no link, never a missing route.
    for (const id of ["ai-instructor", "parent-guardian-dashboard", "ad-free", "enhanced-ai-usage", "higher-ai-usage", "ultra-ai-reasoning", "near-unlimited-ai-usage"] as const) {
      expect(featureToolHref(id, "caie"), id).toBeNull();
    }
    expect(plansHref("caie")).toBe("/pricing?board=caie#plans");
    expect(plansHref(null)).toBe("/pricing#plans");
  });

  it("links a landing page only while it exists, and every written page is live", () => {
    expect(featurePagePath("mcq-solver")).toBe("/features/mcq-solver");
    for (const entry of FEATURES) {
      // A live page always has its words, so no link opens a missing page; a written page is linked.
      expect(entry.pageLive, entry.id).toBe(featurePageContent(entry.id) !== null);
      expect(featurePagePath(entry.id), entry.id).toBe(entry.pageLive ? `/features/${entry.slug}` : null);
      expect(liveFeatureBySlug(entry.slug)?.id ?? null, entry.id).toBe(entry.pageLive ? entry.id : null);
    }
    expect(new Set(FEATURES.map((entry) => entry.slug)).size).toBe(FEATURES.length);
  });

  it("relates features to other registered features, never to themselves", () => {
    for (const entry of FEATURES) {
      expect(entry.related.length, entry.id).toBeGreaterThan(0);
      for (const id of entry.related) {
        expect(id).not.toBe(entry.id);
        expect(BRIEF_FEATURES).toContain(id);
      }
    }
  });

  it("records how far each feature is built, as the audit found", () => {
    const status = Object.fromEntries(FEATURES.map((entry) => [entry.id, entry.status]));
    expect(status).toMatchObject({
      flashcards: "built",
      "mcq-solver": "built",
      "basic-annotation": "built",
      "write-papers-online": "built",
      "track-your-progress": "built",
      "mark-my-answers": "fixture-only",
      "study-assistant": "fixture-only",
      "parent-guardian-dashboard": "fixture-only",
      "ai-instructor": "not-built",
      "ad-free": "not-built",
      "enhanced-ai-usage": "not-built",
    });
    // AI usage levels are discoverable through pages and plans, not menu rows (brief, Phase 2).
    expect(FEATURES.filter((entry) => !entry.inMenu).map((entry) => entry.id)).toEqual(["enhanced-ai-usage", "higher-ai-usage", "ultra-ai-reasoning", "near-unlimited-ai-usage"]);
  });

  it("lists the live pages in the sitemap only with a real site address", () => {
    expect(featureSitemapEntries(undefined)).toEqual([]);
    expect(featureSitemapEntries("")).toEqual([]);
    expect(featureSitemapEntries("not a url")).toEqual([]);
    expect(featureSitemapEntries("ftp://example.com")).toEqual([]);
    const paths = liveFeatures().map((entry) => `/features/${entry.slug}`);
    expect(paths).toContain("/features/mcq-solver");
    expect(featureSitemapEntries("https://www.example.com")).toEqual(paths.map((path) => ({ url: `https://www.example.com${path}` })));
    // The production domain (owner, 19 Dec 2026) is the sitemap's origin.
    expect(SITE_URL.origin).toBe("https://papacambridge.com");
    // The discovery pages first (Phase 3), then each live landing page.
    expect(sitemap()).toEqual(["/features", "/features/free", "/features/premium", ...paths].map((path) => ({ url: `https://papacambridge.com${path}` })));
    // No feature takes a discovery page's address.
    for (const entry of FEATURES) expect(["free", "premium"], entry.id).not.toContain(entry.slug);
  });

  it("holds no price, amount or access check of its own", () => {
    const source = readFileSync(resolve(import.meta.dirname, "../data/features/registry.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(source).not.toMatch(/\$\d|\bamount\b|planQuote|priceLabel|resource-access|ai-marking-access/);
    // No access rule of its own: tiers come from FEATURE_RULES' rules, never a `{ tier, basis }` here.
    expect(source).not.toMatch(/tier:\s*"\w+",\s*basis/);
  });
});
