import HomePage from "@/app/page";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { runSyntheticSearch } from "@/components/search/search-engine";
import { DEFAULT_BOARD_SLUG } from "@/data/boards";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => "/",
}));

function renderHomeWithHeader() {
  // Search covers the chosen board only (owner brief, 14 Dec 2026), so a board is chosen first.
  window.localStorage.setItem("pc_selected_board", DEFAULT_BOARD_SLUG);
  return render(
    <AppProviders>
      <PublicHeader />
      <main id="main-content">
        <HomePage />
      </main>
    </AppProviders>,
  );
}

function typeInHeroSearch(value: string): HTMLInputElement {
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: /search subjects, syllabus codes/i,
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value } });
  return input;
}

// jsdom has no implicit form submission, so "Enter" is the form submit the browser would fire.
function pressEnter(input: HTMLInputElement) {
  const form = input.closest("form");
  if (!form) throw new Error("hero search input is not inside a form");
  fireEvent.submit(form);
}

function suggestionOptions(): HTMLElement[] {
  return within(screen.getByRole("listbox", { name: "Quick search suggestions" })).getAllByRole(
    "option",
  );
}

function activeOptionText(input: HTMLInputElement): string | null {
  const id = input.getAttribute("aria-activedescendant");
  return id ? (document.getElementById(id)?.textContent ?? null) : null;
}

describe("hero search suggestions keyboard support", () => {
  beforeEach(() => push.mockClear());

  it("moves through suggestions with the arrow keys and opens the active one", () => {
    renderHomeWithHeader();
    const expected = runSyntheticSearch({
      query: "0610",
      board: DEFAULT_BOARD_SLUG,
      limit: 5,
    });
    expect(expected.length).toBeGreaterThan(1);

    const input = typeInHeroSearch("0610");
    expect(input).toHaveAttribute("aria-expanded", "true");

    const options = suggestionOptions();
    // Every match plus the "View all results" option, none of them a Tab stop.
    expect(options).toHaveLength(expected.length + 1);
    for (const option of options) expect(option).toHaveAttribute("tabindex", "-1");
    expect(input).toHaveAttribute("aria-activedescendant", options[0]?.id);
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOptionText(input)).toContain(expected[1]?.title);
    expect(suggestionOptions()[1]).toHaveAttribute("aria-selected", "true");
    expect(suggestionOptions()[0]).toHaveAttribute("aria-selected", "false");

    pressEnter(input);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith(expected[1]?.href);
  });

  it("wraps from the first suggestion to 'View all results', which opens the search dialog", async () => {
    renderHomeWithHeader();
    const input = typeInHeroSearch("0610");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(activeOptionText(input)).toContain("View all results for");

    pressEnter(input);
    expect(push).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("0610");
  });

  it("hides suggestions on Escape without clearing the query, and arrows reopen them", () => {
    renderHomeWithHeader();
    const input = typeInHeroSearch("0610");

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(screen.queryByRole("listbox", { name: "Quick search suggestions" })).toBeNull();
    expect(input).toHaveValue("0610");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-activedescendant", suggestionOptions()[0]?.id);
  });

  it("offers 'Browse filters' as the keyboard option when nothing matches", async () => {
    renderHomeWithHeader();
    const input = typeInHeroSearch("zzqqxx-no-match");

    const options = suggestionOptions();
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("Browse filters");
    expect(input).toHaveAttribute("aria-activedescendant", options[0]?.id);

    pressEnter(input);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getByRole("combobox")).toHaveValue("zzqqxx-no-match");
  });
});

describe("header cart button", () => {
  it("names the item count with the right plural", async () => {
    const line = { id: "sample-pack", title: "Sample pack", boardCode: "CAIE", category: "Sample" };
    window.sessionStorage.setItem("pc_cart_v1", JSON.stringify([line]));
    const { unmount } = renderHomeWithHeader();
    expect(await screen.findByRole("button", { name: "Open cart (1 item)" })).toBeInTheDocument();
    unmount();

    // A printed copy counts its quantity, not its line.
    window.sessionStorage.setItem("pc_cart_v1", JSON.stringify([line, { ...line, id: "printed", format: "printed", quantity: 2 }]));
    renderHomeWithHeader();
    expect(await screen.findByRole("button", { name: "Open cart (3 items)" })).toBeInTheDocument();
    window.sessionStorage.clear();
  });
});
