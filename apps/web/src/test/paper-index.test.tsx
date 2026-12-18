import { AppProviders } from "@/components/providers";
import { docBadge, itemParams, seriesIndex, seriesSwitchTarget } from "@/components/workspace/paper-index";
import { canSplitDocs, PaperWorkspace, workspaceDocs } from "@/components/workspace/paper-workspace";
import { findPastPaperItem, getPastPapersFor, type PastPaperCollection } from "@/data/past-papers";
import { chooseOption, openSelect, selectedOption } from "@/test/select-helpers";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
}));

// PDF.js cannot run in jsdom: every document stays in its loading state.
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => {})),
  openPdf: vi.fn(() => ({ promise: new Promise(() => {}), destroy: vi.fn() })),
}));

const CAIE = getPastPapersFor("caie", "igcse", "mathematics-0580")!;
const AQA = getPastPapersFor("aqa", "gcse", "mathematics-8300")!;
const SQA = getPastPapersFor("sqa", "higher", "mathematics")!;
const LISTING = "/boards/caie/igcse/mathematics-0580/past-papers";

const item = (collection: PastPaperCollection, slug: string) => findPastPaperItem(collection, slug)!;
const titles = (collection: PastPaperCollection, slug: string, qualification: string) =>
  seriesIndex(collection, item(collection, slug).group, qualification).map((section) => section.title);

beforeEach(() => {
  nav.replace.mockReset();
  nav.push.mockReset();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", `${LISTING}/2025-mj-42`);
});

describe("series index", () => {
  it("lists only the document types this series has, in reading order, with board terms", () => {
    expect(titles(CAIE, "2025-mj-42", "IGCSE")).toEqual(["Question papers", "Mark schemes", "Examiner reports", "Grade thresholds"]);
    expect(titles(SQA, "2025-may-1", "Higher")).toEqual(["Question papers", "Marking instructions", "Course reports", "Grade boundaries"]);
    expect(docBadge(SQA.rules, "ms")).toBe("MI");
    expect(docBadge(CAIE.rules, "gt")).toBe("GT");
    expect(docBadge(AQA.rules, "gt")).toBe("GB");
  });

  it("leaves out missing documents instead of offering them", () => {
    const group = item(CAIE, "2025-mj-42").group;
    const sections = seriesIndex(CAIE, group, "IGCSE");
    const missing = group.papers.filter((paper) => paper.docs.some((doc) => doc.kind === "ms" && !doc.available));
    expect(missing.length).toBeGreaterThan(0);
    const schemes = sections.find((section) => section.kind === "ms")!.entries.map((entry) => entry.itemSlug);
    for (const paper of missing) expect(schemes).not.toContain(paper.slug);
    expect(sections.find((section) => section.kind === "qp")!.entries).toHaveLength(group.papers.length);
  });

  it("names tiers only where paper numbers repeat, and places reports where the board publishes them", () => {
    const sections = seriesIndex(AQA, item(AQA, "2025-jun-1h").group, "GCSE");
    const papers = sections.find((section) => section.kind === "qp")!.entries.map((entry) => entry.label);
    expect(papers).toContain("Paper 1 · Foundation");
    expect(papers).toContain("Paper 1 · Higher");
    // AQA: an examiner report per paper; boundaries cover the whole qualification.
    expect(sections.find((section) => section.kind === "er")!.entries.every((entry) => entry.itemSlug.endsWith("h") || entry.itemSlug.endsWith("f"))).toBe(true);
    expect(sections.find((section) => section.kind === "gt")!.entries[0]!.detail).toBe("All GCSE subjects");
    // A subject's own series documents need no second line under their series (owner brief, 14 Dec 2026).
    const caieSeries = seriesIndex(CAIE, item(CAIE, "2025-mj-42").group, "IGCSE");
    expect(caieSeries.find((section) => section.kind === "gt")!.entries[0]!.detail).toBeNull();
    // CAIE paper numbers already differ by tier, so labels stay short.
    const caie = seriesIndex(CAIE, item(CAIE, "2025-mj-42").group, "IGCSE")[0]!.entries[0]!;
    expect(caie.label).toBe("Paper 1 · Variant 1");
  });
});

describe("moving between papers", () => {
  it("switches series to the same paper, variant and tier when that series has it", () => {
    expect(seriesSwitchTarget(CAIE, item(CAIE, "2025-mj-42"), "2024-on")).toBe("2024-on-42");
    expect(seriesSwitchTarget(CAIE, item(CAIE, "2025-mj-gt"), "2024-on")).toBe("2024-on-gt");
    expect(seriesSwitchTarget(AQA, item(AQA, "2025-jun-1h"), "2024-jun")).toBe("2024-jun-1h");
    // A series without that variant falls back to the same paper number.
    const fm = CAIE.groups.find((group) => group.session.id === "fm")!;
    const missingVariant = fm.papers.every((paper) => paper.variant !== 1);
    if (missingVariant) {
      const slug = seriesSwitchTarget(CAIE, item(CAIE, "2025-mj-41"), fm.key)!;
      expect(findPastPaperItem(CAIE, slug)).toMatchObject({ type: "paper", paper: { paper: "4" } });
    }
  });

  it("keeps split view and each pane's document type, and never splits a lone document", () => {
    const split = { primary: "qp", secondary: "ms", active: 0 } as const;
    const single = { primary: "qp", secondary: null, active: 0 } as const;
    expect(itemParams(CAIE, "2025-mj-11", "ms", single)).toEqual({ doc: "ms" });
    expect(itemParams(CAIE, "2025-mj-11", "qp", single)).toEqual({ doc: undefined });
    // Either document of another paper opens it as question paper | mark scheme.
    expect(itemParams(CAIE, "2025-mj-11", "ms", split)).toEqual({ doc: undefined, view: "split", side: undefined });
    expect(itemParams(CAIE, "2025-mj-11", "qp", split)).toEqual({ doc: undefined, view: "split", side: undefined });
    expect(itemParams(CAIE, "2025-mj-gt", "gt", split)).toEqual({ doc: undefined });
    const lone = CAIE.papers.find((paper) => paper.docs.filter((doc) => doc.available).length === 1)!;
    expect(itemParams(CAIE, lone.slug, "qp", split)).toEqual({ doc: undefined });
  });

  it("offers split view only with two available documents", () => {
    const paper = item(CAIE, "2025-mj-42");
    expect(canSplitDocs(workspaceDocs(CAIE, paper, "k"))).toBe(true);
    const lone = CAIE.papers.find((p) => p.docs.some((doc) => doc.kind === "ms" && !doc.available))!;
    expect(canSplitDocs(workspaceDocs(CAIE, findPastPaperItem(CAIE, lone.slug)!, "k"))).toBe(false);
    expect(canSplitDocs(workspaceDocs(CAIE, item(CAIE, "2025-mj-gt"), "k"))).toBe(false);
  });
});

function renderWorkspace(itemSlug = "2025-mj-42", initialView: "single" | "split" = "single") {
  return render(
    <AppProviders>
      <PaperWorkspace
        board="caie"
        qualificationSlug="igcse"
        qualificationName="IGCSE"
        subjectSlug="mathematics-0580"
        itemSlug={itemSlug}
        initialDoc={null}
        initialView={initialView}
        initialSide={null}
      />
    </AppProviders>,
  );
}

describe("reader with the index", () => {
  it("marks the open document and switches documents of this paper in place", async () => {
    renderWorkspace();
    const index = screen.getByRole("navigation", { name: "Documents in May June 2025" });
    const open = within(index).getByRole("link", { current: "page" });
    expect(open).toHaveTextContent("Paper 4 · Variant 2");
    expect(open).toHaveAttribute("href", `${LISTING}/2025-mj-42`);

    const schemes = within(index).getByRole("heading", { name: "Mark schemes" }).closest("section")!;
    const scheme = within(schemes).getByRole("link", { name: /Paper 4 · Variant 2/ });
    expect(scheme).toHaveAttribute("href", `${LISTING}/2025-mj-42?doc=ms`);
    fireEvent.click(scheme);
    expect(scheme).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("radio", { name: /Mark scheme/ })[0]).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(window.location.search).toBe("?doc=ms"));

    expect(within(index).getByRole("link", { name: /All papers in May June 2025/ })).toHaveAttribute(
      "href",
      `${LISTING}?year=2025&session=mj`,
    );
  });

  it("switches series without adding history", () => {
    renderWorkspace();
    const series = screen.getByRole("combobox", { name: "Series" });
    expect(selectedOption(series)).toBe("May June 2025");
    chooseOption(series, "October November 2024");
    expect(nav.replace).toHaveBeenCalledWith(`${LISTING}/2024-on-42`, { scroll: false });
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("opens over the document on narrow screens and closes with Escape", () => {
    const { container } = renderWorkspace();
    const toggle = screen.getByRole("button", { name: "Documents in this series" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(container.querySelector(".ws-main")).toHaveAttribute("inert");
    fireEvent.keyDown(screen.getByRole("navigation", { name: /Documents in/ }), { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("Escape in the series list closes only the list, not the index over the document", async () => {
    renderWorkspace();
    const toggle = screen.getByRole("button", { name: "Documents in this series" });
    fireEvent.click(toggle);
    const series = screen.getByRole("combobox", { name: "Series" });
    const listbox = openSelect(series);
    fireEvent.keyDown(listbox, { key: "Escape" });
    await waitFor(() => expect(series).toHaveAttribute("aria-expanded", "false"));
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    // A second Escape, from the index itself, closes it as before.
    fireEvent.keyDown(screen.getByRole("navigation", { name: /Documents in/ }), { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("shows no document switch or split view for a paper without a mark scheme", () => {
    const lone = CAIE.papers.find((p) => p.docs.filter((doc) => doc.available).length === 1)!;
    renderWorkspace(lone.slug, "split");
    expect(screen.queryByRole("radiogroup", { name: "Document" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Split view" })).not.toBeInTheDocument();
    expect(screen.queryByRole("separator", { name: "Resize panes" })).not.toBeInTheDocument();
  });
});
