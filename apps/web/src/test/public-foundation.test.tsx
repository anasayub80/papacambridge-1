import HomePage from "@/app/page";
import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { BRAND_MANIFEST, THEME_STORAGE_KEY, getThemeBootScript } from "@papacambridge/theme";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { join } from "node:path";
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

  it("renders the concise 5-section homepage structure with zero reference-brand leakage", () => {
    const { container } = render(
      <AppProviders>
        <HomePage />
      </AppProviders>,
    );

    // The two display lines must read as one sentence pair, not "exams.Your".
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
    expect(
      screen.getByRole("heading", { name: /Past-paper solving & crash courses/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Faster paper practice\. Zero surprise renewals/i }),
    ).toBeInTheDocument();

    // Prototype concept art: decorative, sized, lazy, AVIF + WebP from public/concept-art,
    // never a logo-emblem crop.
    const inPublic = (path: string) => existsSync(join(process.cwd(), "public", path));
    const art = [...container.querySelectorAll("img")].filter((img) =>
      (img.getAttribute("src") ?? "").startsWith("/concept-art/"),
    );
    expect(art).toHaveLength(8); // hero 1, course light+dark 6, Pro 1
    for (const img of art) {
      const src = img.getAttribute("src") ?? "";
      const avif = img.parentElement?.querySelector('source[type="image/avif"]');
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("width");
      expect(img).toHaveAttribute("height");
      expect(img).toHaveAttribute("loading", "lazy");
      expect(img.parentElement?.tagName).toBe("PICTURE");
      expect(src).toMatch(/\.webp$/);
      expect(src).not.toMatch(/emblem|student/); // logo crops and the rejected student photo
      expect(inPublic(src)).toBe(true);
      expect(inPublic(avif?.getAttribute("srcset") ?? "")).toBe(true);
    }

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/tickring|papafy|paperstack|save my exams|udemy/i);
    // Unapproved coverage, rights or Pro-inclusion claims (docs/PRODUCT.md §4).
    expect(text).not.toMatch(/\bevery past paper\b|\bofficial\b|every supported board|high-yield/i);
  });
});
