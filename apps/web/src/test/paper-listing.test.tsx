import { PaperListing } from "@/components/papers/paper-listing";
import { AppProviders } from "@/components/providers";
import { rememberListing, rememberedListing } from "@/lib/paper-return";
import { chooseOption, selectedOption } from "@/test/select-helpers";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), search: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => nav.search,
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers",
}));

const LISTING = "/boards/caie/igcse/mathematics-0580/past-papers";

function renderListing(search = "") {
  nav.search = new URLSearchParams(search);
  window.history.replaceState(null, "", `${LISTING}${search ? `?${search}` : ""}`);
  return render(
    <AppProviders>
      <PaperListing board="caie" qualificationSlug="igcse" qualificationName="IGCSE" subjectSlug="mathematics-0580" />
    </AppProviders>,
  );
}

beforeEach(() => nav.push.mockReset());

describe("past paper listing", () => {
  it("shows only the filters that apply, with variants under More filters", () => {
    renderListing();
    const filters = screen.getByRole("group", { name: "Filter papers" });
    for (const name of ["Year", "Series", "Paper", "Tier"]) {
      expect(within(filters).getByRole("combobox", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("combobox", { name: "Variant" })).not.toBeInTheDocument();
    const more = screen.getByRole("button", { name: /More filters/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("combobox", { name: "Variant" })).toBeInTheDocument();
  });

  it("restores filters from a shared URL", () => {
    renderListing("year=2025&session=mj&paper=4");
    expect(selectedOption(screen.getByRole("combobox", { name: "Year" }))).toBe("2025");
    expect(screen.getByText("3 papers in 1 series")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "May June 2025" })).toBeInTheDocument();
  });

  it("writes filter changes to the URL without a navigation", async () => {
    renderListing();
    chooseOption(screen.getByRole("combobox", { name: "Year" }), "2024");
    await waitFor(() => expect(window.location.search).toBe("?year=2024"));
    expect(nav.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("groups each paper's documents in one row, with split view only when a mark scheme exists", () => {
    renderListing("year=2025&session=mj&paper=4");
    const row = screen.getByRole("group", { name: /Paper 4 · Variant 2, 0580\/42\/M\/J\/25/ });
    expect(within(row).getByRole("link", { name: /Question paper/ })).toHaveAttribute("href", `${LISTING}/2025-mj-42`);
    const ms = within(row).queryByRole("link", { name: /Mark scheme/ });
    if (ms) {
      expect(ms).toHaveAttribute("href", `${LISTING}/2025-mj-42?doc=ms`);
      expect(within(row).getByRole("link", { name: /Split/ })).toHaveAttribute("href", `${LISTING}/2025-mj-42?view=split`);
    } else {
      expect(within(row).getByText(/not available/)).toBeInTheDocument();
    }
    // Series documents sit with the series heading, one line each (owner brief, 14 Dec 2026): what
    // they cover is still in the link's name, but "All Mathematics papers" is no longer shown under it.
    const docs = screen.getByRole("list", { name: "May June 2025 documents" });
    expect(within(docs).getByRole("link", { name: "Grade thresholds, All Mathematics papers" })).toHaveTextContent("All Mathematics papers");
    expect(docs.querySelector(".pp-sdoc__scope")).toBeNull();
  });

  it("opens the question paper from anywhere on a row, with no extra Tab stop (owner, 12 Dec 2026)", () => {
    renderListing("year=2025&session=mj&paper=4");
    const rows = [...document.querySelectorAll<HTMLElement>("li.pp-row")];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const open = row.querySelector("a.pp-row__open");
      const qp = within(row).getByRole("link", { name: /Question paper/ });
      expect(open).toHaveAttribute("href", qp.getAttribute("href"));
      // Keyboard and screen readers use the Question paper action, so the row link is pointer-only.
      expect(open).toHaveAttribute("tabindex", "-1");
      expect(open).toHaveAttribute("aria-hidden", "true");
    }
    // Opening from the row remembers the filtered listing, as the actions do.
    fireEvent.click(rows[0]!.querySelector("a.pp-row__open")!);
    expect(rememberedListing(LISTING)).toBe(`${LISTING}?year=2025&session=mj&paper=4`);
  });

  it("remembers the filtered listing for the reader's Back control", () => {
    renderListing("year=2025&session=mj&paper=4");
    fireEvent.click(screen.getAllByRole("link", { name: /Question paper/ })[0]!);
    expect(rememberedListing(LISTING)).toBe(`${LISTING}?year=2025&session=mj&paper=4`);
  });

  it("accepts the same listing in the learner area as a Back target (1B.11E)", () => {
    const learner = "/learn/subjects/caie/igcse/mathematics-0580/papers";
    rememberListing(`http://localhost${learner}?year=2025`);
    expect(rememberedListing([LISTING, learner])).toBe(`${learner}?year=2025`);
    // Another subject's learner listing is never a Back target here.
    rememberListing("http://localhost/learn/subjects/caie/igcse/physics-0625/papers");
    expect(rememberedListing([LISTING, learner])).toBeNull();
  });

  it("explains an empty result and offers to clear", () => {
    renderListing("q=zzzz");
    expect(screen.getByText("No papers match “zzzz”")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search all boards" })).toHaveAttribute("href", "/search?q=zzzz");
  });

  it("opens the paper when Enter is pressed on an exact identifier", () => {
    renderListing("q=0580%2F42%2FM%2FJ%2F25");
    fireEvent.submit(screen.getByRole("search"));
    expect(nav.push).toHaveBeenCalledWith(`${LISTING}/2025-mj-42`);
  });
});
