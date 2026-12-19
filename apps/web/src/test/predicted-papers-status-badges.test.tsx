import PricingPage from "@/app/pricing/page";
import { isPredictedLine, predictedInPurchase } from "@/components/pricing/plan-product-addons";
import { AppProviders } from "@/components/providers";
import { productConfiguration } from "@/data/products";
import { NO_ADDONS, planLevel, planQuote, studentPlan } from "@/data/student-plans";
import { planAddonOffer, planPredictedCatalogue } from "@/lib/plan-addons";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { startTransition, useEffect, useState, type Context, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The owner brief "Predicted Papers Checkout — Selected UI Enhancements" (19 Dec 2026,
 * `qa/briefs/predicted-papers-status-badges-brief.md`): a green dot on each subject tab whose Predicted Papers are in the
 * purchase, an "N of M added" badge on the Your subjects card, "Apply these options to both subjects" (or "to all
 * subjects") with a lightning icon, and "Added" beside each subject's Predicted Papers line in the purchase summary.
 * All four read the purchase itself (the selection `planQuote` prices), never the options on screen, so a choice only
 * part made never counts, and they change with the totals at once: on a choice, a change, Clear choices, the summary's
 * ×, Apply and a tab switch.
 *
 * The router here really changes the URL, the page's one record of the choices, as in
 * predicted-papers-live-pricing.test.tsx: `router.replace` starts a transition that waits for the page's new query, and
 * with `nav.held` URLs wait until `arrive()`. Prices and lines come from the fixture data (PC_FIXTURES=1), never here.
 */

type Url = URLSearchParams | Promise<URLSearchParams>;
const nav = vi.hoisted(() => ({
  search: new URLSearchParams(),
  held: false,
  queue: [] as (() => void)[],
  replace: vi.fn<(href: string, options?: unknown) => void>(),
  setUrl: null as ((next: Url) => void) | null,
  Context: null as unknown as Context<Url>,
}));
vi.mock("next/navigation", async () => {
  const React = await import("react");
  nav.Context = React.createContext<Url>(new URLSearchParams());
  return {
    useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
    useParams: () => ({}),
    useSearchParams: () => {
      const url = React.useContext(nav.Context);
      return url instanceof Promise ? React.use(url) : url;
    },
    usePathname: () => "/pricing",
  };
});
nav.replace.mockImplementation((href) => {
  const next = new URLSearchParams(href.split("?")[1] ?? "");
  if (!nav.held) {
    nav.search = next;
    startTransition(() => nav.setUrl!(next));
    return;
  }
  let resolveUrl: (url: URLSearchParams) => void = () => {};
  const arriving = new Promise<URLSearchParams>((done) => {
    resolveUrl = done;
  });
  startTransition(() => nav.setUrl!(arriving));
  nav.queue.push(() => {
    nav.search = next;
    resolveUrl(next);
  });
});
const arrive = () => act(async () => nav.queue.shift()!());

function Router({ initial, children }: { initial: URLSearchParams; children: ReactNode }) {
  const [url, setUrl] = useState<Url>(initial);
  useEffect(() => {
    nav.setUrl = setUrl;
    return () => {
      nav.setUrl = null;
    };
  }, []);
  return <nav.Context value={url}>{children}</nav.Context>;
}

beforeEach(() => {
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  nav.held = false;
  nav.queue = [];
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

function renderPage(search: string) {
  nav.search = new URLSearchParams(search);
  window.localStorage.setItem("pc_selected_board", "caie");
  return render(
    <Router initial={nav.search}>
      <AppProviders>
        <PricingPage />
      </AppProviders>
    </Router>,
  );
}

/** Two O Level subjects on Plus (the owner's screenshot of 19 Dec 2026). */
const TWO = "board=caie&level=o-level&plan=plus&step=add-ons&subject=mathematics-syllabus-d-4024&answers=variants%3Av1&subject2=additional-mathematics-4037&answers2=variants%3Av2";
const MATHS = { name: "Mathematics (Syllabus D) 4024", subject: "mathematics-syllabus-d-4024", key: "variants" } as const;
const ADD_MATHS = { name: "Additional Mathematics 4037", subject: "additional-mathematics-4037", key: "variants2" } as const;
type Subject = { readonly name: string; readonly subject: string; readonly key: string };

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tabOf = (subject: Subject) => screen.getByRole("tab", { name: new RegExp(`^${escaped(subject.name)}`) });
const picker = () => screen.getByRole("group", { name: "Choose your Predicted Papers" });
const predictedCard = () => picker().closest<HTMLElement>(".spcw-pred__card")!;
const subjectsCard = () => screen.getByRole("heading", { name: "Your subjects" }).closest<HTMLElement>("section")!;
const pick = (subject: Subject, group: "Exam Session" | "Variant" | "Plan", value: RegExp) =>
  fireEvent.click(within(within(picker()).getByRole("group", { name: `${subject.name} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));
const summary = () => screen.getByRole("complementary", { name: "Your purchase" });
const groupOf = (subject: Subject) => [...summary().querySelectorAll<HTMLElement>(".spcw-sgroup")].find((group) => group.querySelector(".spcw-sgroup__name")?.textContent === subject.name)!;
/** A subject's Predicted Papers rows in the summary (its group's cart), shown or folded. */
const rowsOf = (subject: Subject) => [...groupOf(subject).querySelectorAll<HTMLElement>(".spcw-cart li")];
const urlLines = (subject: Subject) => (nav.search.get(subject.key) ?? "").split(",").filter(Boolean);

/**
 * Every indicator for every subject: the tab's dot and spoken status, the counter (its badge and its words), and the
 * summary's "Added", which is beside a line exactly when the line is there. `added` lists the subjects in the purchase.
 */
function expectAdded(subjects: readonly Subject[], added: readonly Subject[]) {
  for (const subject of subjects) {
    const on = added.includes(subject);
    const tab = tabOf(subject);
    expect(tab.querySelector(".spcw-tab__dot") !== null, `${subject.name} dot`).toBe(on);
    expect(tab.querySelector(".spcw-tab__dot")?.getAttribute("aria-hidden") ?? "true", subject.name).toBe("true");
    expect(tab.hasAttribute("data-added"), `${subject.name} data-added`).toBe(on);
    expect(tab, subject.name).toHaveAccessibleName(on ? `${subject.name}, Predicted Papers added` : subject.name);
    // No tick any more: one mark for one state.
    expect(tab.querySelector("svg"), subject.name).toBeNull();
    const rows = rowsOf(subject);
    expect(rows, `${subject.name} summary lines`).toHaveLength(on ? 1 : 0);
    for (const row of rows) {
      const badge = row.querySelector(".spcw-line__added");
      expect(badge, subject.name).toHaveClass("tag", "tag--green");
      expect(badge, subject.name).toHaveTextContent(/^, Added$/);
      // Spoken after the line's name (the subject alone under "Your Predicted Papers": owner, 19 Dec 2026), before its price.
      expect(row.querySelector(".spcw-line")!.textContent, subject.name).toMatch(new RegExp(`^${escaped(subject.name)} , Added`));
    }
    expect(urlLines(subject).length, `${subject.name} in the URL`).toBe(on ? 1 : 0);
  }
  const status = within(subjectsCard()).getByRole("status");
  const badge = status.querySelector(".tag");
  if (!added.length) {
    expect(badge).toBeNull();
    expect(status).toHaveTextContent(/^No Predicted Papers added yet$/);
    return;
  }
  expect(badge).toHaveClass("tag", "tag--green");
  expect(badge!.querySelector('[aria-hidden="true"]')).toHaveTextContent(new RegExp(`^${added.length} of ${subjects.length} added$`));
  expect(badge!.querySelector(".sr-only")).toHaveTextContent(new RegExp(`^Predicted Papers added for ${added.length} of ${subjects.length} subjects$`));
}

describe("Predicted Papers status: tab dots, N of M added and Added in the summary (owner brief, 19 Dec 2026)", () => {
  it("shows none for nothing chosen or a choice only part made, then all three once it is complete, and takes them away with it", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const both = [MATHS, ADD_MATHS];
    expectAdded(both, []);
    // Part made: never counted, marked or listed.
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    expectAdded(both, []);
    // Complete: in the purchase, and every indicator says so at once.
    pick(MATHS, "Plan", /^Standard/);
    expectAdded(both, [MATHS]);
    // The open tab keeps its blue (selected) state while its dot shows.
    expect(tabOf(MATHS)).toHaveAttribute("aria-selected", "true");
    // Changed: still one, the line replaced (its options in the summary follow).
    pick(MATHS, "Plan", /^Premium/);
    expectAdded(both, [MATHS]);
    expect(rowsOf(MATHS)[0]).toHaveTextContent(/Premium/);
    // Clear choices: gone from every indicator at once.
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    expectAdded(both, []);
    // Chosen again, then removed by the summary's ×.
    pick(MATHS, "Exam Session", /^October November 2027/);
    pick(MATHS, "Variant", /^Variant 2/);
    pick(MATHS, "Plan", /^Basic/);
    expectAdded(both, [MATHS]);
    fireEvent.click(within(groupOf(MATHS)).getByRole("button", { name: /^Remove Predicted Papers/ }));
    expectAdded(both, []);
  });

  it("counts each subject on its own across tab switches, and the summary's × on one leaves the other", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const both = [MATHS, ADD_MATHS];
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Basic/);
    // Switching tabs changes which one is open, never what is added.
    fireEvent.click(tabOf(ADD_MATHS));
    expect(tabOf(ADD_MATHS)).toHaveAttribute("aria-selected", "true");
    expect(tabOf(MATHS)).toHaveAttribute("aria-selected", "false");
    expectAdded(both, [MATHS]);
    pick(ADD_MATHS, "Exam Session", /^May June 2027/);
    pick(ADD_MATHS, "Variant", /^Variant 2/);
    expectAdded(both, [MATHS]);
    pick(ADD_MATHS, "Plan", /^Standard/);
    expectAdded(both, [MATHS, ADD_MATHS]);
    fireEvent.click(tabOf(MATHS));
    expectAdded(both, [MATHS, ADD_MATHS]);
    // The summary's × on Additional Mathematics (its group opened first): Mathematics stays.
    const group = groupOf(ADD_MATHS);
    fireEvent.click(within(group).getByRole("button", { name: ADD_MATHS.name }));
    fireEvent.click(within(group).getByRole("button", { name: /^Remove Predicted Papers/ }));
    expectAdded(both, [MATHS]);
  });

  it("changes every indicator before the URL comes back from the server, as the totals do", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const both = [MATHS, ADD_MATHS];
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    nav.held = true;
    pick(MATHS, "Plan", /^Standard/);
    // Not arrived yet: the purchase shown is the one just written.
    expect(nav.search.get(MATHS.key)).toBeNull();
    const status = within(subjectsCard()).getByRole("status");
    expect(status).toHaveTextContent("Predicted Papers added for 1 of 2 subjects");
    expect(tabOf(MATHS).querySelector(".spcw-tab__dot")).not.toBeNull();
    expect(rowsOf(MATHS)[0]!.querySelector(".spcw-line__added")).not.toBeNull();
    await arrive();
    expectAdded(both, [MATHS]);
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    expect(status).toHaveTextContent(/^No Predicted Papers added yet$/);
    expect(tabOf(MATHS).querySelector(".spcw-tab__dot")).toBeNull();
    expect(rowsOf(MATHS)).toEqual([]);
    await arrive();
    expectAdded(both, []);
  });
});

describe("Apply these options to both subjects (owner brief, 19 Dec 2026)", () => {
  it("says the owner's words with a bare lightning icon, keeps its behaviour, and updates every indicator at once", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const both = [MATHS, ADD_MATHS];
    const apply = within(predictedCard()).getByRole("button", { name: "Apply these options to both subjects" });
    expect(within(predictedCard()).queryByRole("button", { name: /^Apply to/ })).toBeNull();
    // The lightning icon: lucide's Zap, hidden from screen readers, in no tile of its own.
    const icon = apply.querySelector("svg");
    expect(icon).toHaveClass("lucide-zap");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon!.parentElement).toBe(apply);
    // An outline pill, never the primary fill.
    expect(apply).toHaveClass("btn", "btn--outline", "btn--sm");
    expect(apply).not.toHaveClass("btn--primary");
    // Before the choice is complete it still answers, as before: what is missing, then where.
    expect(apply).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(apply);
    expect(within(predictedCard()).getByRole("status")).toHaveTextContent("Choose the exam session, variant and plan first, then apply them to both subjects.");
    expectAdded(both, []);
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Premium/);
    expectAdded(both, [MATHS]);
    fireEvent.click(apply);
    expect(within(predictedCard()).getByRole("status")).toHaveTextContent(new RegExp(`^Applied to ${escaped(ADD_MATHS.name)} at .+\\. Added to your purchase\\.$`));
    expectAdded(both, [MATHS, ADD_MATHS]);
  });

  it("says Apply these options to all subjects with three, and counts only the subjects it could apply to", async () => {
    // IGCSE fixtures: Physics 0625 sells no Premium package, so Apply leaves it as it was.
    const three = new URLSearchParams({
      board: "caie",
      level: "igcse",
      plan: "plus",
      step: "add-ons",
      subject: "mathematics-0580",
      answers: "variants:v2",
      subject2: "accounting-0452",
      answers2: "variants:v1",
      subject3: "physics-0625",
      answers3: "variants:v1",
    });
    renderPage(three.toString());
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const maths = { name: "Mathematics 0580", subject: "mathematics-0580", key: "variants" };
    const accounting = { name: "Accounting 0452", subject: "accounting-0452", key: "variants2" };
    const physics = { name: "Physics 0625", subject: "physics-0625", key: "variants3" };
    const all = [maths, accounting, physics];
    expectAdded(all, []);
    const apply = within(predictedCard()).getByRole("button", { name: "Apply these options to all subjects" });
    expect(apply.querySelector("svg.lucide-zap")).not.toBeNull();
    pick(maths, "Exam Session", /^May June 2027/);
    pick(maths, "Variant", /^Variant 1/);
    pick(maths, "Plan", /^Premium/);
    expectAdded(all, [maths]);
    fireEvent.click(apply);
    // The note still names the subject left out, and why.
    expect(within(predictedCard()).getByRole("status")).toHaveTextContent(`Not applied to Physics 0625: it isn't sold with these options. Choose on its own tab.`);
    expectAdded(all, [maths, accounting]);
    // Physics chosen on its own tab: three of three.
    fireEvent.click(tabOf(physics));
    expect(within(predictedCard()).getByRole("button", { name: "Apply these options to all subjects" })).toBeInTheDocument();
    pick(physics, "Exam Session", /^May June 2027/);
    pick(physics, "Variant", /^Variant 1/);
    pick(physics, "Plan", /^Basic/);
    expectAdded(all, [maths, accounting, physics]);
  });
});

describe("one source for every indicator", () => {
  it("reads 'added' from the quote's charged Predicted Papers lines, never one waiting uncharged", () => {
    const level = planLevel("caie", "o-level")!;
    const plus = studentPlan("plus");
    const product = planPredictedCatalogue("caie", level).find((entry) => entry.subjectId === MATHS.subject)!;
    const variation = productConfiguration(product.slug)!.variations.find((entry) => entry.options.package === "pkg-pro")!;
    const line = `${product.slug}~${variation.id}`;
    const given = { ...NO_ADDONS, subject: MATHS.subject, answers: { variants: ["v1"] }, added: [line] };
    const charged = planQuote(plus, given, planAddonOffer("caie", level, plus, given));
    expect(charged.lines.filter(isPredictedLine).map((entry) => entry.id)).toEqual([`added-${line}`]);
    expect(predictedInPurchase(charged)).toBe(true);
    // The variants still to choose: the line waits uncharged (`held`), so it isn't "added".
    const waiting = { ...given, answers: {} };
    const held = planQuote(plus, waiting, planAddonOffer("caie", level, plus, waiting));
    expect(held.held.map((entry) => entry.id)).toEqual([`added-${line}`]);
    expect(predictedInPurchase(held)).toBe(false);
    // Nothing chosen.
    const none = { ...given, added: [] };
    expect(predictedInPurchase(planQuote(plus, none, planAddonOffer("caie", level, plus, none)))).toBe(false);
  });

  it("keeps the open tab blue when its Predicted Papers are added, uses the shared green tag and the theme's green, and adds no small type", () => {
    const pricing = readFileSync(resolve(import.meta.dirname, "../app/pricing/pricing.css"), "utf8");
    // The green border is for a tab that isn't open; nothing gives the open tab a green border or ring.
    expect(pricing).toContain('.spcw-tab[data-added]:not([aria-selected="true"]) { border-color: var(--green); }');
    expect(pricing).not.toMatch(/\.spcw-tab\[data-added\]\[aria-selected="true"\]/);
    expect(pricing).not.toMatch(/spcw-tab__tick/);
    const dot = pricing.match(/\.spcw-tab__dot \{[^}]*\}/)?.[0] ?? "";
    expect(dot).toContain("var(--green)");
    expect(dot).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|shadow|gradient/i);
    // The counter and Added are the shared tag (12px, `--type-min`): no font size of their own.
    const own = pricing.match(/[^{}]*(spcw-subject__|spcw-line__added)[^{]*\{[^}]*\}/g) ?? [];
    expect(own.length).toBeGreaterThan(2);
    for (const rule of own) expect(rule).not.toMatch(/font-size|#[0-9a-f]{3,8}\b|gradient|box-shadow/i);
    const site = readFileSync(resolve(import.meta.dirname, "../app/site.css"), "utf8");
    expect(site).toMatch(/\.tag \{[^}]*font-size: 12px/);
    expect(site).toContain(".tag--green { background: var(--green-tint); color: var(--green); }");
    // The Apply button: an accent outline, no fill of its own; the icon in the accent colour.
    expect(pricing).toContain(".spcw-pred .spcw-pred__apply, .spcw-pred .spcw-pred__apply:hover { border-color: var(--accent); }");
    expect(pricing).toContain(".spcw-pred__apply svg { flex: none; color: var(--accent); }");
  });
});
