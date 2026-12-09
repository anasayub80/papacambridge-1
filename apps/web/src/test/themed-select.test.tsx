import { Select } from "@papacambridge/ui/select";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { chooseOption, closeSelect, openSelect, selectedOption } from "./select-helpers";

const FRUIT = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "blueberry", label: "Blueberry" },
  { value: "cherry", label: "Cherry", disabled: true },
  { value: "damson", label: "Damson" },
] as const;
type Fruit = (typeof FRUIT)[number]["value"];

function Harness({ onChange, initial = "banana" }: { onChange?: (value: Fruit) => void; initial?: Fruit }) {
  const [value, setValue] = useState<Fruit>(initial);
  return (
    <>
      <span id="fruit-label">Fruit</span>
      <Select
        aria-labelledby="fruit-label"
        name="fruit"
        value={value}
        options={FRUIT}
        onValueChange={(next) => {
          onChange?.(next);
          setValue(next);
        }}
      />
      <button type="button">After</button>
    </>
  );
}

const combobox = () => screen.getByRole("combobox", { name: "Fruit" });
const highlighted = () => screen.getAllByRole("option").find((option) => option.hasAttribute("data-highlighted"));
const key = (target: Element, name: string) => fireEvent.keyDown(target, { key: name });

describe("themed select (@papacambridge/ui/select)", () => {
  it("is a labelled combobox that shows its value and opens a listbox of options", () => {
    render(<Harness />);
    const trigger = combobox();
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveTextContent("Banana");

    const listbox = openSelect(trigger);
    expect(trigger).toHaveAttribute("aria-controls", listbox.id);
    expect(within(listbox).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Apple",
      "Banana",
      "Blueberry",
      "Cherry",
      "Damson",
    ]);
    expect(within(listbox).getByRole("option", { name: "Banana" })).toHaveAttribute("aria-selected", "true");
    expect(within(listbox).getByRole("option", { name: "Cherry" })).toHaveAttribute("aria-disabled", "true");
  });

  it("chooses with a click, closes and returns focus to the control", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    chooseOption(combobox(), "Damson");
    expect(onChange).toHaveBeenCalledWith("damson");
    expect(combobox()).toHaveTextContent("Damson");
    expect(combobox()).toHaveAttribute("aria-expanded", "false");
    expect(selectedOption(combobox())).toBe("Damson");
  });

  it("does not report a change when the chosen option is picked again, like a native select", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    chooseOption(combobox(), "Banana");
    expect(onChange).not.toHaveBeenCalled();
  });

  /** Opens from the keyboard and waits until the list has focus and highlights the chosen option. */
  async function openWithKeyboard(trigger: HTMLElement, chosen: string) {
    act(() => trigger.focus());
    key(trigger, "ArrowDown");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(highlighted()).toHaveTextContent(chosen));
    await waitFor(() => expect(screen.getByRole("listbox").contains(document.activeElement)).toBe(true));
  }
  const press = async (name: string, expected: string) => {
    key(document.activeElement!, name);
    await waitFor(() => expect(highlighted()).toHaveTextContent(expected));
  };

  it("moves with arrows, Home and End, never chooses a disabled option and chooses with Enter", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = combobox();
    // Opening highlights the chosen option.
    await openWithKeyboard(trigger, "Banana");
    const listbox = screen.getByRole("listbox");

    await press("ArrowDown", "Blueberry");
    // A disabled option can be reached (and read) but not chosen.
    await press("ArrowDown", "Cherry");
    key(document.activeElement!, "Enter");
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await press("Home", "Apple");
    await press("End", "Damson");
    await press("ArrowUp", "Cherry");
    await press("ArrowUp", "Blueberry");

    key(document.activeElement!, "Enter");
    expect(onChange).toHaveBeenLastCalledWith("blueberry");
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
    // Closed: the list may stay mounted for type-ahead, but hidden from everyone.
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(listbox).not.toBeVisible();
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveTextContent("Blueberry");
  });

  it("finds an option by typing its first letters", async () => {
    render(<Harness />);
    await openWithKeyboard(combobox(), "Banana");
    await press("d", "Damson");
    await press("a", "Damson");
  });

  it("closes with Escape without changing the value and gives focus back", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = combobox();
    await openWithKeyboard(trigger, "Banana");
    await press("ArrowDown", "Blueberry");
    closeSelect(screen.getByRole("listbox"));
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent("Banana");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("closes on a press outside without changing the value", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = combobox();
    await openWithKeyboard(trigger, "Banana");
    await press("ArrowDown", "Blueberry");
    const outside = screen.getByText("Fruit");
    fireEvent.pointerDown(outside);
    fireEvent.mouseDown(outside);
    fireEvent.pointerUp(outside);
    fireEvent.mouseUp(outside);
    fireEvent.click(outside);
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent("Banana");
  });

  it("is named by a visible <label for> and submits its value with a form", () => {
    const submitted = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted(new FormData(event.currentTarget).get("fruit"));
        }}
      >
        <label htmlFor="pick">Pick a fruit</label>
        <HarnessWithId />
        <button type="submit">Send</button>
      </form>,
    );
    const trigger = screen.getByLabelText("Pick a fruit");
    expect(trigger).toHaveAttribute("role", "combobox");
    chooseOption(trigger, "Apple");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(submitted).toHaveBeenCalledWith("apple");
  });

  it("opens inside the element in full screen, where an overlay on <body> would be out of sight", () => {
    const stage = document.createElement("div");
    document.body.appendChild(stage);
    const original = Object.getOwnPropertyDescriptor(Document.prototype, "fullscreenElement");
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => stage });
    try {
      render(<Harness />);
      act(() => {
        document.dispatchEvent(new Event("fullscreenchange"));
      });
      const listbox = openSelect(combobox());
      expect(stage.contains(listbox)).toBe(true);
    } finally {
      if (original) Object.defineProperty(document, "fullscreenElement", original);
      else delete (document as { fullscreenElement?: unknown }).fullscreenElement;
      stage.remove();
    }
  });
});

function HarnessWithId() {
  const [value, setValue] = useState<Fruit>("banana");
  return <Select id="pick" name="fruit" value={value} options={FRUIT} onValueChange={setValue} />;
}
