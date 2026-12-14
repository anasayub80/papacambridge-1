import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BoardSelector } from "@/components/header/board-selector";
import { PublicHeader } from "@/components/header/public-header";
import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), params: {} as Record<string, string> }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useParams: () => nav.params,
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

beforeEach(() => {
  nav.push.mockClear();
  nav.params = {};
});

/** The selected radio carries the one shared check badge; no other radio has a check. */
function expectSelected(group: HTMLElement, code: RegExp) {
  const radios = within(group).getAllByRole("radio");
  const checked = radios.filter((radio) => radio.getAttribute("aria-checked") === "true");
  expect(checked).toHaveLength(1);

  const marks = group.querySelectorAll<HTMLElement>(".bcheck");
  expect(marks).toHaveLength(1);
  const mark = marks[0] as HTMLElement;
  expect(checked[0]).toContainElement(mark);
  expect(mark).toHaveAttribute("aria-hidden", "true");
  expect(mark.querySelector("svg")).not.toBeNull();
  // The mark is decorative, so it never changes the radio's name.
  expect(checked[0]).toHaveAccessibleName(code);
}

async function openMobileMenu() {
  render(
    <AppProviders>
      <PublicHeader />
    </AppProviders>,
  );
  const button = screen.getByRole("button", { name: "Open navigation menu" });
  button.focus();
  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog", { name: "Navigation" });
  return { button, dialog };
}

describe("phone menu board switch", () => {
  it("marks the selected board with the check badge and moves it on click", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "edexcel");
    const { dialog } = await openMobileMenu();
    const group = within(dialog).getByRole("radiogroup", { name: "Exam board" });
    expectSelected(group, /^Edexcel$/);

    fireEvent.click(within(group).getByRole("radio", { name: "WJEC" }));
    expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("wjec");
    expectSelected(group, /^WJEC$/);
  });

  it("keeps one Tab stop and moves the check with the arrow keys", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    const { dialog } = await openMobileMenu();
    const group = within(dialog).getByRole("radiogroup", { name: "Exam board" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.filter((radio) => radio.tabIndex === 0)).toHaveLength(1);
    expectSelected(group, /^CAIE$/);

    fireEvent.keyDown(within(group).getByRole("radio", { name: "CAIE" }), { key: "End" });
    expect(within(group).getByRole("radio", { name: "SQA" })).toHaveFocus();
    expectSelected(group, /^SQA$/);
  });

  it("closes on Escape and returns focus to the menu button", async () => {
    const { button, dialog } = await openMobileMenu();
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull());
    expect(button).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(button).toHaveFocus());
  });
});

describe("selected board looks the same in every picker", () => {
  it("homepage chips carry the check badge on the selected board", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "edexcel");
    render(
      <AppProviders>
        <BoardDiscoverySection />
      </AppProviders>,
    );
    const group = screen.getByRole("radiogroup", { name: "Select active exam board" });
    expectSelected(group, /^Edexcel$/);
    fireEvent.click(within(group).getByRole("radio", { name: "IB" }));
    expectSelected(group, /^IB$/);
  });

  it("header panel rows carry the same check badge", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "ccea");
    render(
      <AppProviders>
        <BoardSelector />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change exam board. Current board: CCEA" }));
    const group = await screen.findByRole("radiogroup", { name: "Candidate exam boards" });
    expectSelected(group, /CCEA/);
    fireEvent.keyDown(within(group).getByRole("radio", { name: /CCEA/ }), { key: "ArrowDown" });
    expectSelected(group, /SQA/);
  });

  it("styles the selected state with tint, edge, weight and an unsqueezable check", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/site.css"), "utf8");
    const rule = (selector: string) => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return css.match(new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`))?.[1] ?? "";
    };

    const chip = rule('.bchip[aria-checked="true"]');
    expect(chip).toMatch(/background: var\(--accent-tint\)/);
    expect(chip).toMatch(/border-color: var\(--accent-line\)/);
    expect(chip).toMatch(/font-weight: 600/);

    const row = rule('.bpanel__item[aria-checked="true"]');
    expect(row).toMatch(/background: var\(--accent-tint\)/);
    expect(row).toMatch(/box-shadow: inset 0 0 0 1px var\(--accent-line\)/);
    expect(rule('.bpanel__item[aria-checked="true"] .bpanel__name')).toMatch(/font-weight: 600/);

    // The check sat in the chip's flex row and was squeezed to 0.2px in narrow 4-column grids.
    expect(rule(".bcheck")).toMatch(/flex: none/);
    expect(rule(".bchip .bcheck")).toMatch(/position: absolute/);
  });
});
