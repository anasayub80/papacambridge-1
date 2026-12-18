import { CourseShowcase } from "@/components/home/course-showcase";
import { getFeaturedCourses } from "@/data/course-list";
import { getCourseCategory } from "@/data/course-model";
import { getCourseSummaries } from "@/data/course-list";
import { getBoardTerms } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { AppProviders } from "@/components/providers";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
}));

/** jsdom has no layout: give the row a size and a scroll position by hand. */
function setRowGeometry(track: HTMLElement, { scrollWidth, clientWidth, scrollLeft }: Record<string, number>) {
  Object.defineProperty(track, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperty(track, "clientWidth", { configurable: true, value: clientWidth });
  Object.defineProperty(track, "scrollLeft", { configurable: true, writable: true, value: scrollLeft });
}

// The chosen board's featured courses only (owner brief, 14 Dec 2026).
const FEATURED = getFeaturedCourses().filter((course) => course.board.slug === "caie");

describe("homepage course showcase", () => {
  beforeEach(() => window.localStorage.setItem("pc_selected_board", "caie"));

  it("shows no course until a board is chosen, and never another board's", () => {
    window.localStorage.removeItem("pc_selected_board");
    const none = render(
      <AppProviders>
        <CourseShowcase />
      </AppProviders>,
    );
    expect(screen.queryByRole("list", { name: "Sample courses" })).toBeNull();
    expect(screen.getByText("Choose your exam board at the top of the page to see its courses.")).toBeInTheDocument();
    none.unmount();
    window.localStorage.setItem("pc_selected_board", "caie");
    render(
      <AppProviders>
        <CourseShowcase />
      </AppProviders>,
    );
    for (const link of within(screen.getByRole("list", { name: "Sample courses" })).getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/courses\/caie-/);
    }
  });

  it("shows every sample course once as a whole-card link with category, title and one metadata row", () => {
    render(
      <AppProviders>
        <CourseShowcase />
      </AppProviders>,
    );
    const list = screen.getByRole("list", { name: "Sample courses" });
    const cards = within(list).getAllByRole("listitem");
    expect(cards).toHaveLength(FEATURED.length);
    expect(FEATURED.length).toBeGreaterThanOrEqual(3);

    // Only courses in one of the owner's three categories (17 Dec 2026): the board's courses with no
    // category yet are not in the row, though they exist.
    // All three categories since their sample courses (owner brief, 18 Dec 2026).
    expect(new Set(FEATURED.map((course) => course.category))).toEqual(new Set(["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]));
    const unlisted = getCourseSummaries().filter((course) => course.board.slug === "caie" && course.category === null);
    expect(unlisted.length).toBeGreaterThan(0);
    for (const course of unlisted) expect(list.querySelector(`a[href="${routes.course(course.slug)}"]`)).toBeNull();

    for (const course of FEATURED) {
      // The card is one link named by the course title; nothing else in it is interactive.
      const link = within(list).getByRole("link", { name: course.title });
      const card = link.closest("li")!;
      expect(within(card).getAllByRole("link")).toHaveLength(1);
      expect(within(card).queryByRole("button")).toBeNull();
      expect(link).toHaveAttribute("href", routes.course(course.slug));
      expect(routes.course(course.slug)).toMatch(/^\/courses\/[a-z0-9-]+$/);
      const heading = within(card).getByRole("heading", { level: 3, name: course.title });
      // Chrome drops whitespace-only text nodes from accessible names ("Mathematics0580—…"), so
      // the title's spaces must sit inside its word-bearing text nodes.
      const blank = [...heading.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && !n.textContent?.trim());
      expect(blank).toHaveLength(0);

      // Category as students read it, then board · qualification · code (the code named for
      // screen readers with the board's own term).
      const label = getCourseCategory(course.category!).title;
      expect(["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"]).toContain(label);
      // (The cover prints the type too, hidden from assistive technology: the card body says it.)
      expect(within(card.querySelector<HTMLElement>(".cc__body")!).getByText(label)).toBeInTheDocument();
      const codeTerm = getBoardTerms(course.board.slug).codeTerm;
      expect(link).toHaveAccessibleDescription(
        `${label} ${course.board.code} · ${course.qualification.name}${codeTerm ? ` · ${codeTerm} ${course.subject.code}` : ""}`,
      );

      // No per-card badge or long description: the section carries the one "Sample" disclosure.
      expect(within(card).queryByText("Sample")).toBeNull();
      expect(card.textContent).not.toContain(course.summary);

      // The cover: the shared course cover, decorative, in the course type's colour; its only
      // image is the official wordmark (no subject photo or strip art).
      const cover = card.querySelector(".cc__cover")!;
      expect(cover).toHaveClass("ccov", `ccov--${course.category}`);
      expect(cover).toHaveAttribute("aria-hidden", "true");
      expect(card.querySelector("picture")).toBeNull();
      expect([...card.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual(["/brand/papacambridge-wordmark-dark.png"]);
      expect(cover.querySelector(".ccov__subject")).toHaveTextContent(course.subject.name);
      expect(cover.querySelector(".cc__play")).not.toBeNull();
    }

    // Courses of one subject never sit side by side (the order the subject strips used to give).
    const subjectOf = (card: HTMLElement) => card.querySelector(".ccov__subject")!.textContent;
    // Mathematics, Biology, Chemistry and Physics since the Full Syllabus and Topical Solved samples (18 Dec 2026).
    expect(new Set(cards.map(subjectOf)).size).toBe(4);
    cards.slice(1).forEach((card, i) => expect(subjectOf(card)).not.toBe(subjectOf(cards[i]!)));

    // No invented ratings, prices, counts or availability.
    const text = list.textContent ?? "";
    expect(text).not.toMatch(/[$£€]|\brating|\bstars?\b|\d+\s*(lessons|students|learners|reviews|hours)|enrol|available now/i);
  });

  it("only shows the previous/next controls when the row overflows, and they scroll by whole cards", async () => {
    render(
      <AppProviders>
        <CourseShowcase />
      </AppProviders>,
    );
    const track = screen.getByRole("list", { name: "Sample courses" });
    // jsdom: nothing overflows, so the controls stay out of the way.
    expect(screen.queryByRole("button", { name: "Next courses" })).toBeNull();

    const scrollBy = vi.fn();
    track.scrollBy = scrollBy as unknown as typeof track.scrollBy;
    setRowGeometry(track, { scrollWidth: 2400, clientWidth: 1000, scrollLeft: 0 });
    act(() => {
      fireEvent.scroll(track);
    });
    const next = await screen.findByRole("button", { name: "Next courses" });
    const prev = screen.getByRole("button", { name: "Previous courses" });
    expect(prev).toHaveAttribute("aria-disabled", "true");
    expect(next).toHaveAttribute("aria-disabled", "false");
    expect(next).toHaveAttribute("aria-controls", track.id);

    fireEvent.click(prev);
    expect(scrollBy).not.toHaveBeenCalled();
    fireEvent.click(next);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(scrollBy.mock.calls[0]![0]).toMatchObject({ left: expect.any(Number) });
    expect(scrollBy.mock.calls[0]![0].left).toBeGreaterThan(0);

    // At the far end, "Next" is disabled but keeps focus (it is not hidden or removed).
    next.focus();
    setRowGeometry(track, { scrollWidth: 2400, clientWidth: 1000, scrollLeft: 1400 });
    act(() => {
      fireEvent.scroll(track);
    });
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "true"));
    expect(prev).toHaveAttribute("aria-disabled", "false");
    expect(next).toHaveFocus();
    fireEvent.click(next);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    fireEvent.click(prev);
    expect(scrollBy.mock.calls[1]![0].left).toBeLessThan(0);
  });

  it("brings a focused card that is cut off at either edge fully into view, on a snap position", async () => {
    render(
      <AppProviders>
        <CourseShowcase />
      </AppProviders>,
    );
    const track = screen.getByRole("list", { name: "Sample courses" });
    // A 720px row, 32px side padding, 304px cards every 320px (2 fit), scrolled by `scrolled`.
    track.style.padding = "0 32px";
    let scrolled = 0;
    Object.defineProperty(track, "scrollLeft", { configurable: true, get: () => scrolled });
    vi.spyOn(track, "getBoundingClientRect").mockReturnValue({ left: 0, right: 720 } as DOMRect);
    const cards = within(track).getAllByRole("listitem");
    cards.forEach((card, i) => {
      vi.spyOn(card, "getBoundingClientRect").mockImplementation(
        () => ({ left: 32 + i * 320 - scrolled, right: 32 + i * 320 + 304 - scrolled }) as DOMRect,
      );
    });
    const scrollTo = vi.fn();
    track.scrollTo = scrollTo as unknown as typeof track.scrollTo;
    const links = within(track).getAllByRole("link");

    expect(links.length).toBeGreaterThanOrEqual(3);

    // Card 2 is fully in view: nothing moves.
    act(() => links[1]!.focus());
    await new Promise((r) => requestAnimationFrame(r));
    expect(scrollTo).not.toHaveBeenCalled();

    // Card 3 shows only 16px at the right edge: move to the first snap position that shows all of it.
    act(() => links[2]!.focus());
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
    expect(scrollTo.mock.calls[0]![0]).toMatchObject({ left: 320 });

    // Scrolled to card 2, Shift+Tab back to card 1 (cut off at the left): its own snap position.
    scrolled = 320;
    act(() => links[0]!.focus());
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2));
    expect(scrollTo.mock.calls[1]![0]).toMatchObject({ left: 0 });
  });
});
