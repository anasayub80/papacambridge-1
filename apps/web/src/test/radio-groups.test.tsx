import { metadata } from "@/app/layout";
import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { GlobalSearchModal } from "@/components/search/global-search";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { ThemeSwitch } from "@papacambridge/ui";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
}));

describe("single-choice groups share radio keyboard behavior", () => {
  it("board picker has one tab stop and Arrow/Home/End move and select", () => {
    render(
      <AppProviders>
        <BoardDiscoverySection />
      </AppProviders>,
    );
    const group = screen.getByRole("radiogroup", { name: "Select active exam board" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.filter((radio) => radio.tabIndex === 0)).toHaveLength(1);

    const caie = within(group).getByRole("radio", { name: /CAIE/ });
    expect(caie).toHaveAttribute("tabindex", "0");

    // Arrow keys move the pending choice; click, Enter or Space chooses (as in the header's picker),
    // so nothing is chosen silently (owner brief, 14 Dec 2026).
    fireEvent.keyDown(caie, { key: "ArrowRight" });
    const edexcel = within(group).getByRole("radio", { name: /Edexcel/ });
    expect(edexcel).toHaveAttribute("aria-checked", "true");
    expect(edexcel).toHaveFocus();
    expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBeNull();
    fireEvent.click(edexcel);
    expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("edexcel");

    fireEvent.keyDown(edexcel, { key: "End" });
    expect(within(group).getByRole("radio", { name: /SQA/ })).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(within(group).getByRole("radio", { name: /SQA/ }), { key: "ArrowRight" });
    expect(caie).toHaveAttribute("aria-checked", "true");
  });

  it("theme switch moves with arrow keys and accepts a distinct group name", () => {
    const onChange = vi.fn();
    render(<ThemeSwitch preference="system" onChange={onChange} label="Footer color theme" />);

    const group = screen.getByRole("radiogroup", { name: "Footer color theme" });
    fireEvent.keyDown(within(group).getByRole("radio", { name: "System theme" }), {
      key: "ArrowLeft",
    });
    expect(onChange).toHaveBeenCalledWith("dark");
  });

  it("search filters are a radio group and results are not Tab stops", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    render(
      <AppProviders>
        <GlobalSearchModal open onOpenChange={() => {}} initialQuery="Biology" />
      </AppProviders>,
    );

    const filters = screen.getByRole("radiogroup", { name: "Filter search category" });
    fireEvent.keyDown(within(filters).getByRole("radio", { name: "All" }), { key: "ArrowRight" });
    expect(within(filters).getByRole("radio", { name: "Papers" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.queryByRole("tab")).toBeNull();

    fireEvent.keyDown(within(filters).getByRole("radio", { name: "Papers" }), { key: "Home" });
    const options = screen.getAllByRole("option");
    expect(options.length).toBeGreaterThan(0);
    expect(options.every((option) => option.tabIndex === -1)).toBe(true);
  });
});

describe("prototype guards", () => {
  it("keeps the synthetic prototype out of search indexes", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
