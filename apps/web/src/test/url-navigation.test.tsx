import { CourseCatalog } from "@/components/courses/course-catalog";
import { AppProviders } from "@/components/providers";
import { SearchResults } from "@/components/search/search-results";
import { StoreCatalog } from "@/components/store/catalog";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { TOPICAL_SOLVED_ID, TOPICAL_SOLVED_TITLE, YEARLY_SOLVED_ID, YEARLY_SOLVED_TITLE } from "@/data/solved-past-papers";
import { routes } from "@/lib/routes";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The address bar as Next.js keeps it: `useSearchParams` re-renders on a link, on Back and on
 * `history.replaceState` (Next.js syncs that with its router), like the real router.
 */
const nav = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let search = new URLSearchParams();
  return {
    get search() {
      return search;
    },
    set(next: string) {
      search = new URLSearchParams(next);
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
});

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
    useParams: () => ({}),
    usePathname: () => window.location.pathname,
    useSearchParams: () => useSyncExternalStore(nav.subscribe, () => nav.search, () => nav.search),
    notFound: () => {
      throw new Error("NEXT_NOT_FOUND");
    },
    redirect: (url: string) => {
      throw new Error(`NEXT_REDIRECT ${url}`);
    },
  };
});

const originalReplaceState = window.history.replaceState.bind(window.history);

/** Opens the page at an address, as a refresh would. */
function openAt(href: string) {
  originalReplaceState(null, "", href);
  nav.set(window.location.search);
}

/** A header menu link (or Back) to the same page with another query. */
function follow(href: string) {
  act(() => {
    window.history.pushState(null, "", href);
    nav.set(window.location.search);
  });
}

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function renderPage(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
  vi.spyOn(window.history, "replaceState").mockImplementation((data, unused, url) => {
    originalReplaceState(data, unused, url);
    nav.set(window.location.search);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("courses: header menu links show their category without a refresh", () => {
  const radio = (title: string) =>
    within(screen.getByRole("radiogroup", { name: "Course category" })).getByRole("radio", { name: new RegExp(`^${title},`) });
  const FULL = "Full Syllabus Video Courses";
  const YEARLY = "Yearly Solved Past Papers Video Courses";
  const TOPICAL = "Topical Solved Past Papers Video Courses";

  it("follows each link, Back included, and keeps the page's own changes in place", async () => {
    openAt(routes.courses({ category: "full-syllabus", board: "caie" }));
    renderPage(<CourseCatalog />);
    expect(radio(FULL)).toHaveAttribute("aria-checked", "true");

    // The recording's steps: Courses menu → Yearly, then → Topical.
    follow(routes.courses({ category: "yearly-solved-past-papers", board: "caie" }));
    expect(radio(YEARLY)).toHaveAttribute("aria-checked", "true");
    follow(routes.courses({ category: "topical-solved-past-papers", board: "caie" }));
    expect(radio(TOPICAL)).toHaveAttribute("aria-checked", "true");

    // A pill and a search on the page are mirrored to the address bar without starting over:
    // the same search box keeps its text and focus.
    fireEvent.click(radio(YEARLY));
    await waitFor(() => expect(nav.search.get("category")).toBe("yearly-solved-past-papers"));
    const input = screen.getByLabelText("Find a course");
    input.focus();
    fireEvent.change(input, { target: { value: "0610" } });
    await waitFor(() => expect(nav.search.get("q")).toBe("0610"));
    expect(screen.getByLabelText("Find a course")).toBe(input);
    expect(input).toHaveValue("0610");
    expect(document.activeElement).toBe(input);
    expect(radio(YEARLY)).toHaveAttribute("aria-checked", "true");

    // The menu link to a category chosen on the page earlier still opens it, with no old search.
    follow(routes.courses({ category: "full-syllabus", board: "caie" }));
    follow(routes.courses({ category: "yearly-solved-past-papers", board: "caie" }));
    expect(radio(YEARLY)).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Find a course")).toHaveValue("");

    // Back to an address the page wrote itself.
    follow(`/courses?category=yearly-solved-past-papers&board=caie&q=0610`);
    expect(screen.getByLabelText("Find a course")).toHaveValue("0610");
  });

  it("drops a search still waiting to be written when a menu link opens another category", async () => {
    openAt(routes.courses({ category: "full-syllabus", board: "caie" }));
    renderPage(<CourseCatalog />);
    fireEvent.change(screen.getByLabelText("Find a course"), { target: { value: "physics" } });
    follow(routes.courses({ category: "topical-solved-past-papers", board: "caie" }));
    await wait(400);
    expect(nav.search.get("q")).toBeNull();
    expect(nav.search.get("category")).toBe("topical-solved-past-papers");
    expect(radio(TOPICAL)).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Find a course")).toHaveValue("");
  });
});

describe("products: header menu links show their category without a refresh", () => {
  const title = () => screen.getByRole("heading", { level: 1 }).textContent;

  it("follows each link and keeps the page's own changes in place", async () => {
    openAt(routes.products({ type: YEARLY_SOLVED_ID, board: "caie" }));
    renderPage(<StoreCatalog />);
    expect(title()).toBe(YEARLY_SOLVED_TITLE);
    follow(routes.products({ type: TOPICAL_SOLVED_ID, board: "caie" }));
    expect(title()).toBe(TOPICAL_SOLVED_TITLE);

    const categories = screen.getByRole("radiogroup", { name: "Category" });
    fireEvent.click(within(categories).getByRole("radio", { name: new RegExp(`^${YEARLY_SOLVED_TITLE},`) }));
    await waitFor(() => expect(nav.search.get("type")).toBe(YEARLY_SOLVED_ID));
    expect(title()).toBe(YEARLY_SOLVED_TITLE);

    follow(routes.products({ type: TOPICAL_SOLVED_ID, board: "caie" }));
    expect(title()).toBe(TOPICAL_SOLVED_TITLE);
  });
});

describe("search: See all results shows the new query without a refresh", () => {
  const LABEL = "Search CAIE subjects, codes, papers and courses";

  it("follows the link and keeps typing on the page in place", async () => {
    openAt(routes.search("0580", { board: "caie" }));
    renderPage(<SearchResults />);
    expect(screen.getByLabelText(LABEL)).toHaveValue("0580");
    follow(routes.search("0610", { board: "caie" }));
    expect(screen.getByLabelText(LABEL)).toHaveValue("0610");

    const input = screen.getByLabelText(LABEL);
    fireEvent.change(input, { target: { value: "0625" } });
    await waitFor(() => expect(nav.search.get("q")).toBe("0625"));
    expect(screen.getByLabelText(LABEL)).toBe(input);
    expect(input).toHaveValue("0625");
  });
});
