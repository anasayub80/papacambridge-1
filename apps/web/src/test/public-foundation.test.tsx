import HomePage from "@/app/page";
import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { BRAND_MANIFEST, THEME_STORAGE_KEY, getThemeBootScript } from "@papacambridge/theme";
import { BrandMark } from "@papacambridge/ui";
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
    expect(BRAND_MANIFEST.wordmark.src).toBe("/brand/papacambridge-wordmark.png");
    expect(BRAND_MANIFEST.wordmarkDark.src).toBe("/brand/papacambridge-wordmark-dark.png");
    expect(BRAND_MANIFEST.palette.red).toBe("#C41419");
    expect(BRAND_MANIFEST.palette.navy).toBe("#14114D");
    expect(BRAND_MANIFEST.palette.green).toBe("#005728");
    expect(BRAND_MANIFEST.palette.lightBg).toBe("#FFFFFF");
    expect(BRAND_MANIFEST.palette.darkBg).toBe("#000000");
    expect(getThemeBootScript()).toContain(THEME_STORAGE_KEY);
  });

  it("shows the brand as the official text logo, never as typed lettering", () => {
    const { container } = render(<BrandMark />);
    // The colour logo for the light theme and the owner's white one for the dark theme; CSS shows
    // only the active theme's copy (jsdom loads no stylesheet, so both are in the tree here).
    const logos = screen.getAllByRole("img", { name: "PapaCambridge" });
    expect(logos.map((img) => [img.getAttribute("src"), img.className])).toEqual([
      [BRAND_MANIFEST.wordmark.src, "brand__logo logo--light"],
      [BRAND_MANIFEST.wordmarkDark.src, "brand__logo logo--dark"],
    ]);
    expect(container.textContent).toBe("");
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

  it("renders the homepage sections with labelled feature previews and zero reference-brand leakage", () => {
    window.localStorage.setItem("pc_selected_board", "caie");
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
    expect(screen.getByRole("heading", { name: /Products for focused revision/i })).toBeInTheDocument();
    // Courses: heading, one section-level "Sample" disclosure (not one per card) and the link to
    // all courses beside the heading; the explanatory blocks under the row are gone.
    const courses = screen.getByRole("region", { name: "Explore our courses" });
    expect(within(courses).getAllByText("Sample")).toHaveLength(1);
    expect(within(courses).getByText(/illustrative examples, not live courses/i)).toBeInTheDocument();
    expect(within(courses).getByRole("link", { name: "View all courses" })).toHaveAttribute("href", "/courses");
    expect(within(courses).getAllByRole("list")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: /One-time payment\. No automatic renewal/i }),
    ).toBeInTheDocument();
    // The plans band reads the plan names from the pricing config and links to the plans page.
    const plans = document.getElementById("pro")!;
    expect(within(plans).getByText("Student Plans", { selector: ".eyebrow" })).toBeInTheDocument();
    // Go, Plus, Pro and Ultra with the owner's prices (pricing reference, 14 Dec 2026).
    for (const name of ["Go", "Plus", "Pro", "Ultra"]) expect(within(plans).getByText(new RegExp(`^${name}\\b`))).toBeInTheDocument();
    expect(within(plans).getByText(/^Plus · \$99/)).toBeInTheDocument();
    expect(within(plans).getByText(/^Ultra · \$199/)).toBeInTheDocument();
    // The retired Basic and Premium plans; Basic and Premium Predicted Papers are the variants' levels (owner, 16 Dec 2026).
    expect(plans.textContent).not.toMatch(/\b(Basic|Premium)\b(?! Predicted Papers)|\$(129|249|259|299|399)\b/);
    expect(within(plans).getByRole("link", { name: /Explore Student Plans/ })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("heading", { name: /Start with your exam board/i })).toBeInTheDocument();

    // The search and board picker come before any decorative preview in the page order. All five
    // tiles are captures of implemented features (owner brief, 17 Dec 2026; the book illustration
    // went on 8 Dec 2026), each opening its own demo.
    const search = screen.getByRole("combobox", { name: /search subjects, syllabus codes/i });
    const previewButtons = screen.getAllByRole("button", { name: /^View feature demo:/ });
    expect(previewButtons).toHaveLength(5);
    expect(screen.getByRole("button", { name: "View feature demo: MCQ solver" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^View (illustration|sample preview):/ })).toBeNull();
    // The hero's only pictures are those captures: no asset-pack artwork.
    for (const picture of container.querySelectorAll(".gx picture")) expect(picture.closest(".pv__shot")).not.toBeNull();
    for (const button of previewButtons) {
      expect(button).toHaveAttribute("aria-haspopup", "dialog");
      expect(search.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(boards[7]!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    // Sample screens elsewhere are drawn in HTML, tagged "Sample"; the hero's captures are tagged
    // "Prototype". All are decorative.
    const previews = [...container.querySelectorAll(".pv")];
    expect(container.querySelectorAll(".gx .pv--shot")).toHaveLength(5);
    for (const preview of previews) {
      expect(preview).toHaveAttribute("aria-hidden", "true");
      expect(preview.querySelector(".pv__tag")?.textContent).toBe(preview.classList.contains("pv--shot") ? "Prototype" : "Sample");
    }
    // Images are the official logo or standalone asset-pack art (decorative, lazy, explicit
    // native size, a light and a dark file each); never flattened mockups, the rejected student
    // hero, redrawn emblems or the unapproved original logo, and no stock photos.
    const images = [...container.querySelectorAll("img")];
    const art = new Map<string, Set<string>>();
    for (const img of images) {
      const src = img.getAttribute("src") ?? "";
      expect(img).toHaveAttribute("alt", "");
      if ([BRAND_MANIFEST.logo.src, BRAND_MANIFEST.wordmark.src, BRAND_MANIFEST.wordmarkDark.src].includes(src)) continue;
      // Feature captures: lazy, at the tile's size, AVIF first (homepage-showcase.test.tsx).
      if (/^\/showcase\/[a-z]+\/thumb-(light|dark)-640\.webp$/.test(src)) {
        expect(img).toHaveAttribute("loading", "lazy");
        continue;
      }
      const match = /^\/art\/([a-z-]+)-(light|dark)\.webp$/.exec(src);
      expect(match, src).not.toBeNull();
      expect(src).not.toMatch(/concept|section|student|emblem|original/);
      expect(img).toHaveAttribute("loading", "lazy");
      expect(Number(img.getAttribute("width"))).toBeLessThanOrEqual(389);
      expect(img.closest("picture")?.querySelector('source[type="image/avif"]')).toHaveAttribute(
        "srcset",
        src.replace(/\.webp$/, ".avif"),
      );
      const [, name, theme] = match!;
      art.set(name!, (art.get(name!) ?? new Set()).add(theme!));
    }
    // Course covers are composed in type (`CourseCover`, 16 Dec 2026): no subject strip images.
    expect([...art.keys()].sort()).toEqual(["pro-laptop"]);
    for (const themes of art.values()) expect([...themes].sort()).toEqual(["dark", "light"]);

    // The lightbox is only in the page while open; Escape closes it and focus goes back. (jsdom
    // cannot play the demo video.)
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(previewButtons[1]!);
    const lightbox = screen.getByRole("dialog", { name: "Feature demos" });
    expect(lightbox).toHaveTextContent(/Recorded from the PapaCambridge prototype\. Papers, questions and lessons are synthetic samples\./);
    expect(lightbox).not.toHaveTextContent(/not a live feature/);
    fireEvent.click(within(lightbox).getByRole("button", { name: "Next feature" }));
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
