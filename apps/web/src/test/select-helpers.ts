import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect } from "vitest";

/*
 * Drives the site's themed select (@papacambridge/ui/select) the way a person does: open the list
 * from the combobox, then read or choose an option. It stands in for `toHaveValue` and
 * `fireEvent.change`, which only work on a native <select>.
 */

/** Opens the list from its combobox (a click, as with Enter or a tap) and returns the listbox. */
export function openSelect(combobox: HTMLElement): HTMLElement {
  expect(combobox).toHaveAttribute("role", "combobox");
  if (combobox.getAttribute("aria-expanded") !== "true") fireEvent.click(combobox);
  expect(combobox).toHaveAttribute("aria-expanded", "true");
  return screen.getByRole("listbox");
}

/** Closes an open list with Escape, as a keyboard user would. */
export function closeSelect(listbox: HTMLElement) {
  fireEvent.keyDown(listbox, { key: "Escape" });
}

/** The name of the option the select holds: the one its list marks `aria-selected` (a native option's `selected`). */
export function selectedOption(combobox: HTMLElement): string | null {
  const listbox = openSelect(combobox);
  const selected = within(listbox)
    .getAllByRole("option")
    .filter((option) => option.getAttribute("aria-selected") === "true");
  expect(selected.length).toBeLessThanOrEqual(1);
  const name = selected[0]?.textContent ?? null;
  closeSelect(listbox);
  return name;
}

/** Chooses an option by its name with a full mouse click (Base UI commits only clicks that start on the option). */
export function chooseOption(combobox: HTMLElement, name: string | RegExp) {
  const listbox = openSelect(combobox);
  const option = within(listbox).getByRole("option", { name });
  act(() => {
    fireEvent.pointerDown(option);
    fireEvent.mouseDown(option);
    fireEvent.mouseUp(option);
    fireEvent.click(option);
  });
}
