import HomePage from "@/app/page";
import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { BRAND_MANIFEST, THEME_STORAGE_KEY, getThemeBootScript } from "@papacambridge/theme";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
}));

describe("PapaCambridge Phase 1A.1 refined public homepage", () => {
  it("uses the approved PapaCambridge brand palette and official logo manifest", () => {
    expect(BRAND_MANIFEST.name).toBe("PapaCambridge");
    expect(BRAND_MANIFEST.logo.src).toBe("/brand/papacambridge-logo.png");
    expect(BRAND_MANIFEST.palette.red).toBe("#C41419");
    expect(BRAND_MANIFEST.palette.navy).toBe("#14114D");
    expect(BRAND_MANIFEST.palette.green).toBe("#005728");
    expect(BRAND_MANIFEST.palette.lightBg).toBe("#FFFFFF");
    expect(BRAND_MANIFEST.palette.darkBg).toBe("#000000");
    expect(getThemeBootScript()).toContain(THEME_STORAGE_KEY);
  });

  it("persists selected exam board across re-mounts and updates qualification pills", () => {
    const first = render(
      <AppProviders>
        <BoardDiscoverySection />
      </AppProviders>,
    );

    const edexcelRadio = screen.getByRole("radio", { name: /Edexcel/i });
    fireEvent.click(edexcelRadio);

    expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("edexcel");
    expect(edexcelRadio).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Edexcel levels:/i)).toBeInTheDocument();

    first.unmount();

    render(
      <AppProviders>
        <BoardDiscoverySection />
      </AppProviders>,
    );

    expect(screen.getByRole("radio", { name: /Edexcel/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("renders the homepage sections with labelled sample previews and zero reference-brand leakage", () => {
    const { container } = render(
      <AppProviders>
        <HomePage />
      </AppProviders>,
    );

    // The display words must read as one sentence pair, not "exams.Your".
    expect(
      screen.getByRole("heading", { level: 1, name: "Your exams. Your preparation." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Choose your exam board/i })).toBeInTheDocument();
    // The board picker sits right under the hero search: eight boards, one selected.
    const boards = within(
      screen.getByRole("radiogroup", { name: "Select active exam board" }),
    ).getAllByRole("radio");
    expect(boards).toHaveLength(8);
    expect(boards.filter((radio) => radio.getAttribute("aria-checked") === "true")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: /Study resources for CAIE/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Study packs for focused revision/i })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Past-paper solving & crash courses/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Faster paper practice\. Zero surprise renewals/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Start with your exam board/i })).toBeInTheDocument();

    // The search and board picker come before any decorative preview in the page order.
    const search = screen.getByRole("combobox", { name: /search subjects, syllabus codes/i });
    const previewButtons = screen.getAllByRole("button", { name: /^View sample preview:/ });
    expect(previewButtons).toHaveLength(5);
    for (const button of previewButtons) {
      expect(button).toHaveAttribute("aria-haspopup", "dialog");
      expect(search.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(boards[7]!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    // Sample screens are drawn in HTML: decorative, and each one visibly tagged "Sample".
    const previews = [...container.querySelectorAll(".pv")];
    expect(previews.length).toBeGreaterThanOrEqual(5);
    for (const preview of previews) {
      expect(preview).toHaveAttribute("aria-hidden", "true");
      expect(preview.querySelector(".pv__tag")?.textContent).toBe("Sample");
    }
    // The only images are the official logo; no prototype concept art or stock photos.
    const images = [...container.querySelectorAll("img")];
    for (const img of images) {
      expect(img.getAttribute("src")).toBe(BRAND_MANIFEST.logo.src);
      expect(img).toHaveAttribute("alt", "");
    }

    // The lightbox is only in the page while open; Escape closes it and focus goes back.
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(previewButtons[1]!);
    const lightbox = screen.getByRole("dialog", { name: "Sample previews" });
    expect(lightbox).toHaveTextContent(/Sample preview, not a live feature/);
    fireEvent.click(within(lightbox).getByRole("button", { name: "Next preview" }));
    expect(within(lightbox).getByText("3 / 5")).toBeInTheDocument();
    fireEvent.keyDown(lightbox, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(previewButtons[2]).toHaveFocus();

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/tickring|papafy|paperstack|save my exams|udemy/i);
    // Unapproved coverage, rights or Pro-inclusion claims (docs/PRODUCT.md §4).
    expect(text).not.toMatch(/\bevery past paper\b|\bofficial\b|every supported board|high-yield/i);
  });
});
