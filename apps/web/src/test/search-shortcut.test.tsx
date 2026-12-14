import HomePage from "@/app/page";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => "/",
}));

function renderHomeWithHeader() {
  // Search covers the chosen board only (owner brief, 14 Dec 2026).
  window.localStorage.setItem("pc_selected_board", "caie");
  return render(
    <AppProviders>
      <PublicHeader />
      <main id="main-content">
        <HomePage />
      </main>
    </AppProviders>,
  );
}

function pressCommandK() {
  act(() => {
    fireEvent.keyDown(window, { key: "k", metaKey: true });
  });
}

// Counts mounted dialogs, including any hidden from assistive tech by another open modal.
function mountedDialogCount(): number {
  return document.querySelectorAll('[role="dialog"]').length;
}

describe("global search shortcut", () => {
  it("opens exactly one search dialog on the homepage and toggles it closed", async () => {
    renderHomeWithHeader();
    expect(mountedDialogCount()).toBe(0);

    pressCommandK();
    await waitFor(() => expect(mountedDialogCount()).toBeGreaterThan(0));
    expect(mountedDialogCount()).toBe(1);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);

    pressCommandK();
    await waitFor(() => expect(mountedDialogCount()).toBe(0));
  });

  it("opens the shared dialog with the hero chip query prefilled", async () => {
    renderHomeWithHeader();

    // The chips are the chosen board's own examples (CAIE here).
    fireEvent.click(screen.getByRole("button", { name: "0610" }));

    await waitFor(() => expect(mountedDialogCount()).toBe(1));
    expect(screen.getByRole("combobox")).toHaveValue("0610");
  });
});
