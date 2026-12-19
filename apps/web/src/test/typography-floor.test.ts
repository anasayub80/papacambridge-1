/**
 * Small type (owner brief "Mobile Navigation & Site-wide Typography Improvements", 19 Dec 2026;
 * UI_GUIDELINES §3): the theme's floor for text under the 16px body. Sentence text (hints, errors,
 * notes, descriptions, sub-lines, captions, fine print) is 14px, short metadata 13px, and nothing is
 * smaller than 12px (tags, badges, keyboard keys, counters, uppercase labels, chart ticks), at every
 * width: phone rules never step text below it.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "..");
const ROOT = resolve(SRC, "../../..");
const read = (path: string) => readFileSync(path, "utf8");

const files = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : files(path, ext);
    return ext.test(entry.name) ? [path] : [];
  });

const rules = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1]!.trim().replace(/\s+/g, " "),
    body: m[2]!,
  }));

// Known exceptions: the cart's miniature covers are artwork drawn to a thumbnail's scale, and the
// retired learner sidebar's rules (`lsb__`) are no longer rendered. The Parent / Guardian stylesheet
// is checked like every other since its 1D.7 work landed (bd97a99).
const EXEMPT = /cart-art|lsb__/;

describe("the small-type floor", () => {
  it("is three theme tokens", () => {
    const tokens = read(resolve(ROOT, "packages/theme/src/tokens.css"));
    expect(tokens).toMatch(/--type-note: 14px;/);
    expect(tokens).toMatch(/--type-meta: 13px;/);
    expect(tokens).toMatch(/--type-min: 12px;/);
  });

  it("keeps every stylesheet's text at 12px or more", () => {
    const sheets = [...files(SRC, /\.css$/), ...files(resolve(ROOT, "packages/ui/src"), /\.css$/)];
    expect(sheets.length).toBeGreaterThan(15);
    const under: string[] = [];
    for (const path of sheets) {
      for (const { selector, body } of rules(read(path))) {
        const size = body.match(/font-size:\s*([0-9.]+)px/);
        if (size && Number(size[1]) < 12 && !EXEMPT.test(selector)) under.push(`${relative(SRC, path)}: ${selector} ${size[1]}px`);
      }
    }
    expect(under).toEqual([]);
  });

  it("keeps the shared components' text at 12px or more", () => {
    const sources = [...files(resolve(ROOT, "packages/ui/src"), /\.tsx?$/), ...files(resolve(SRC, "components"), /\.tsx$/)];
    const under = sources.flatMap((path) => [...read(path).matchAll(/text-\[([0-9.]+)px\]/g)].filter((m) => Number(m[1]) < 12).map((m) => `${relative(ROOT, path)}: ${m[0]}`));
    expect(under).toEqual([]);
    expect(read(resolve(ROOT, "packages/ui/src/tabs.tsx"))).toContain("text-(length:--type-min)");
  });

  it("sets sentence text at 14px on every width, phones included", () => {
    const expectNote = (file: string, selector: string, count: number) => {
      const found = rules(read(resolve(SRC, file))).filter((rule) => rule.selector === selector && /font-size/.test(rule.body));
      expect(found, `${file} ${selector}`).toHaveLength(count);
      for (const rule of found) expect(rule.body, `${file} ${selector}`).toMatch(/font-size: (var\(--type-note\)|14px)/);
    };
    // Form hints and errors, the auth screens' smaller copies included.
    expectNote("app/site.css", ".ff__hint", 1);
    expectNote("app/(auth)/auth.css", ".au .au-field .ff__hint", 1);
    expectNote("app/(auth)/auth.css", ".au .au-field .ff__err", 1);
    expectNote("app/(auth)/auth.css", ".au-fine", 1);
    // Notes that used to step down on phones.
    expectNote("app/site.css", ".gx__note", 2);
    expectNote("app/site.css", ".gx__step", 2);
    expectNote("app/mcq/[board]/[qualification]/[subject]/solve/solver.css", ".mqw-foot", 2);
    expectNote("app/pricing/pricing.css", ".spc-cmp__feat b + span", 2);
    // Sample-data notes, the profile menu's name line and the cart's suggestions.
    expectNote("app/site.css", ".sample-note", 1);
    expectNote("app/site.css", ".ghm__who span", 1);
    expectNote("app/site.css", ".csugg__sub", 1);
    // The Parent / Guardian portal: its notes, the child switcher's sub-line, the report's footer and
    // the reviewer panel's notes.
    expectNote("components/parent/parent.css", ".gd-note", 1);
    expectNote("components/parent/parent.css", ".gd-mi__sub", 1);
    expectNote("components/parent/parent.css", ".gd-rfoot", 1);
    expectNote("components/parent/parent.css", ".gd-rev__note", 1);
  });

  it("lets the progress chart's week labels wrap at the floor instead of cutting them off", () => {
    const css = read(resolve(SRC, "app/learn/progress.css"));
    const x = css.match(/\.prg-chart__x \{[^}]*\}/)![0];
    expect(x).toContain("font-size: var(--type-min)");
    expect(x).toContain("height: 38px");
    expect(x).not.toContain("nowrap");
    // The grid's baseline sits on the labels' top edge.
    expect(css).toContain(".prg-chart__grid { position: absolute; inset: 0 0 38px 40px; pointer-events: none; }");
  });

  it("gives the Parent / Guardian chart's week labels room for two lines at the floor", () => {
    const css = read(resolve(SRC, "components/parent/parent.css"));
    const x = css.match(/\.gd-chart__x \{[^}]*\}/)![0];
    expect(x).toContain("font-size: var(--type-min)");
    expect(x).toContain("line-height: 16px");
    expect(x).toContain("height: 38px");
    expect(css).toContain("grid-auto-columns: minmax(0, 1fr); gap: 4px; height: 180px; }");
  });
});
