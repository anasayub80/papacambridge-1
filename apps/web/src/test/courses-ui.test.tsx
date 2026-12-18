import CoursePage from "@/app/courses/[course]/page";
import CoursesPage, { generateMetadata as generateCoursesMetadata } from "@/app/courses/page";
import CoursePlayerPage from "@/app/prototype/course-player/[course]/page";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { PROGRESS_PREFIX } from "@/components/course-player/progress-store";
import { AppProviders } from "@/components/providers";
import { isWorkspacePath } from "@/components/site-chrome";
import { VideoPlayer } from "@/components/video/video-player";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { courseCategoryName, courseLessons, getCourse, getCourses, LEGACY_COURSE_SLUGS, SAMPLE_CLIPS } from "@/data/courses";
import { SYNTHETIC_SEARCH_ITEMS } from "@/data/synthetic-catalog";
import { previewRedirect } from "@/lib/preview-redirects";
import { routes } from "@/lib/routes";
import { chooseOption } from "@/test/select-helpers";
import { parseVtt } from "@/lib/vtt";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ search: new URLSearchParams(), pathname: "/courses" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_PERMANENT_REDIRECT ${url}`);
  },
}));

const SOLVING = "caie-igcse-mathematics-0580-yearly-solved-past-papers";
// A former crash course: no category yet (owner brief, 17 Dec 2026), so reachable but not listed.
const CRASH = "caie-igcse-physics-0625-crash-course";
const NO_DEMO = "ib-dp-physics-crash-course";
/** No price, currency, rating or learner count may appear: none is decided. */
/** No other currency, ratings or counts. US dollars appear only as a labelled sample price (fixture environment, Batch 5). */
const INVENTED = /[£€₹]|\b(GBP|EUR|PKR|XTS)\b|\brating|\bstars?\b|\d+\s*(students|learners|reviews|enrolled)/i;

const publicDir = resolve(import.meta.dirname, "../../public");
const COMMAND_WORDS_VTT = readFileSync(resolve(publicDir, "samples/video/command-words.vtt"), "utf8");

function renderWithProviders(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

/** jsdom has no media pipeline: play/pause flip `paused` and fire the events a browser would. */
function mockMedia() {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, "paused", { configurable: true, value: false });
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, "paused", { configurable: true, value: true });
    this.dispatchEvent(new Event("pause"));
  });
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
}

function withDuration(video: HTMLVideoElement, duration: number) {
  let time = 0;
  Object.defineProperty(video, "duration", { configurable: true, value: duration });
  Object.defineProperty(video, "currentTime", {
    configurable: true,
    get: () => time,
    set: (value: number) => {
      time = value;
    },
  });
  fireEvent.loadedMetadata(video);
}

beforeEach(() => {
  nav.search = new URLSearchParams();
  nav.pathname = "/courses";
  window.history.replaceState(null, "", "/courses");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("course fixtures in discovery", () => {
  it("give every listed course one search result that opens its course page, named by its category", () => {
    const items = SYNTHETIC_SEARCH_ITEMS.filter((item) => item.kind === "course");
    const listed = getCourses().filter((course) => course.category !== null);
    expect(items.map((item) => item.href).sort()).toEqual(listed.map((course) => routes.course(course.slug)).sort());
    for (const item of items) expect(item.accessLabel).toBe("Course preview");
    // Named by the course's own category: all three have sample courses (owner brief, 18 Dec 2026).
    for (const item of items) {
      const course = listed.find((entry) => routes.course(entry.slug) === item.href)!;
      expect(item.subtitle.startsWith(`${courseCategoryName(course.category)} · `), item.href).toBe(true);
    }
    expect(new Set(listed.map((course) => course.category))).toEqual(new Set(["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]));
    // A course with no category yet isn't found.
    expect(items.some((item) => item.href === routes.course(CRASH))).toBe(false);
  });

  it.each([
    [["courses"], "/courses"],
    [["courses", "yearly-solved-past-papers"], "/courses?category=yearly-solved-past-papers"],
    // Categories from before the owner's three (17 Dec 2026).
    [["courses", "crash-courses"], "/courses"],
    [["courses", "past-paper-solving"], "/courses?category=yearly-solved-past-papers"],
    [["courses", "topical-past-papers"], "/courses?category=topical-solved-past-papers"],
    [["courses", "igcse-math-0580-past-paper-solving"], `/courses/${SOLVING}`],
    [["boards", "aqa", "gcse", "biology-8461", "courses"], "/courses/aqa-gcse-biology-8461-yearly-solved-past-papers"],
    // Mathematics 0580 has a listed course in each category (owner brief, 18 Dec 2026), so the catalogue opens filtered to it.
    [["boards", "caie", "igcse", "mathematics-0580", "courses"], "/courses?board=caie&qualification=igcse&subject=mathematics&code=0580"],
    [["boards", "ocr", "gcse", "mathematics-j560", "courses"], "/courses?board=ocr"],
  ])("send the old placeholder %j to %s", (segments, target) => {
    expect(previewRedirect(segments)).toBe(target);
  });

  it("send every legacy course link to a course that exists, and keep unknown ones as placeholders", () => {
    for (const [legacy, slug] of Object.entries(LEGACY_COURSE_SLUGS)) {
      expect(getCourse(slug)).toBeDefined();
      expect(previewRedirect(["courses", legacy])).toBe(`/courses/${slug}`);
    }
    expect(previewRedirect(["courses", "not-a-course"])).toBeNull();
  });

  it("treat the lesson player as a full-window workspace (no site header or footer)", () => {
    expect(isWorkspacePath(`/prototype/course-player/${SOLVING}`)).toBe(true);
    expect(isWorkspacePath(`/courses/${SOLVING}`)).toBe(false);
    expect(isWorkspacePath("/prototype/course-player")).toBe(false);
  });

  it("parse the sample captions into transcript lines", () => {
    const cues = parseVtt(COMMAND_WORDS_VTT);
    expect(cues.length).toBeGreaterThan(3);
    expect(cues[0]).toMatchObject({ start: 0, end: 4 });
    expect(cues[0]!.text).toMatch(/^Synthetic sample video/);
    for (let i = 1; i < cues.length; i++) expect(cues[i]!.start).toBeGreaterThanOrEqual(cues[i - 1]!.start);
  });
});

describe("course catalog", () => {
  // Courses are listed for the header's board only (owner brief, 14 Dec 2026), and only those in a category (17 Dec 2026).
  const forBoard = (slug: string) => getCourses().filter((c) => c.board.slug === slug && c.category !== null);
  const countText = (code: string, n: number) => `${n} sample ${code} ${n === 1 ? "course" : "courses"}`;
  const listed = () => Array.from(document.querySelectorAll<HTMLAnchorElement>(".ccat__group a")).map((link) => link.getAttribute("href"));
  const switchBoard = (slug: string) =>
    act(() => {
      window.localStorage.setItem(BOARD_STORAGE_KEY, slug);
      window.dispatchEvent(new Event("pc:board-change"));
    });

  it("asks for an exam board before listing any course, never choosing one", async () => {
    renderWithProviders(await CoursesPage({ searchParams: Promise.resolve({}) } as PageProps<"/courses">));
    expect(screen.getByRole("heading", { level: 1, name: "Video courses" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Choose your exam board/ })).toBeInTheDocument();
    expect(listed()).toHaveLength(0);
  });

  it("lists the chosen board's sample courses by category, with a count and a sample disclosure", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    renderWithProviders(await CoursesPage({ searchParams: Promise.resolve({}) } as PageProps<"/courses">));
    expect(screen.getByRole("heading", { level: 1, name: "Video courses" })).toBeInTheDocument();
    expect(screen.getByText(/Sample courses/)).toBeInTheDocument();
    const caie = forBoard("caie");
    expect(caie.length).toBeGreaterThan(0);
    expect(screen.getByText(countText("CAIE", caie.length))).toBeInTheDocument();
    expect(listed().sort()).toEqual(caie.map((course) => routes.course(course.slug)).sort());
    // No other board's course, and no board filter: the header's board button changes it.
    expect(screen.queryByRole("combobox", { name: "Board" })).toBeNull();
    expect(screen.getByText(/Change the board from the board button in the header/)).toBeInTheDocument();
    // Cards never load video and show no invented facts.
    expect(document.querySelector("video")).toBeNull();
    expect(document.body.textContent).not.toMatch(INVENTED);
    expect(document.body.textContent).not.toMatch(/\$|\bUSD\b/);
  });

  it("reads filters from the URL and narrows the board's options", () => {
    nav.search = new URLSearchParams("category=yearly-solved-past-papers&board=caie");
    renderWithProviders(<CourseCatalog />);
    const expected = forBoard("caie").filter((c) => c.category === "yearly-solved-past-papers");
    expect(screen.getByText(countText("CAIE", expected.length))).toBeInTheDocument();
    // "Yearly Solved Past Papers Video Courses, 3" in Chrome (jsdom trims the separator's space).
    expect(
      screen.getByRole("radio", { name: new RegExp(`^Yearly Solved Past Papers Video Courses, ?${expected.length}$`) }),
    ).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("heading", { name: "Yearly Solved Past Papers Video Courses" })).toBeInTheDocument();
    // The code filter uses the board's own term.
    expect(screen.getByRole("combobox", { name: "Syllabus code" })).toBeInTheDocument();
  });

  it("moves an old category address on with its other filters: a renamed one for good, Crash Courses for now", async () => {
    const open = (query: Record<string, string>) => CoursesPage({ searchParams: Promise.resolve(query) } as PageProps<"/courses">);
    await expect(open({ category: "past-paper-solving", board: "caie" })).rejects.toThrow(
      "NEXT_PERMANENT_REDIRECT /courses?category=yearly-solved-past-papers&board=caie",
    );
    await expect(open({ category: "topical-past-papers", q: "physics" })).rejects.toThrow(
      "NEXT_PERMANENT_REDIRECT /courses?category=topical-solved-past-papers&q=physics",
    );
    await expect(open({ category: "crash-courses", board: "caie" })).rejects.toThrow("NEXT_REDIRECT /courses?board=caie");
    // Today's categories and plain addresses render.
    for (const category of ["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]) {
      await expect(open({ category })).resolves.toBeTruthy();
    }
  });

  it("names each category page by the category, with one canonical address", async () => {
    const meta = (query: Record<string, string>) => generateCoursesMetadata({ searchParams: Promise.resolve(query) } as PageProps<"/courses">);
    expect(await meta({ category: "topical-solved-past-papers", q: "x" })).toMatchObject({
      title: "Topical Solved Past Papers Video Courses · Courses",
      alternates: { canonical: "/courses?category=topical-solved-past-papers" },
    });
    expect(await meta({})).toMatchObject({ title: "Courses", alternates: { canonical: "/courses" } });
    expect((await meta({})).description).toBe(
      "Sample catalog of Full Syllabus Video Courses, Yearly Solved Past Papers Video Courses and Topical Solved Past Papers Video Courses, by board, qualification and subject.",
    );
  });

  it("ignores filter values that match nothing in the catalog", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.search = new URLSearchParams("category=bogus&board=nowhere&subject=astrology");
    renderWithProviders(<CourseCatalog />);
    expect(screen.getByText(countText("CAIE", forBoard("caie").length))).toBeInTheDocument();
  });

  it("searches by code, writes the filters to the address bar and clears them", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    renderWithProviders(<CourseCatalog />);
    fireEvent.change(screen.getByLabelText("Find a course"), { target: { value: "0610" } });
    await waitFor(() => expect(screen.getByText(countText("CAIE", 1))).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Biology 0610" })).toHaveAttribute(
      "href",
      routes.course("caie-igcse-biology-0610-yearly-solved-past-papers"),
    );
    await waitFor(() => expect(window.location.search).toContain("q=0610"));
    fireEvent.click(screen.getAllByRole("button", { name: /Clear/ })[0]!);
    await waitFor(() => expect(screen.getByText(countText("CAIE", forBoard("caie").length))).toBeInTheDocument());
  });

  it("follows the header's board: a new board lists only its courses, keeping the category", async () => {
    nav.search = new URLSearchParams("category=yearly-solved-past-papers&board=caie");
    renderWithProviders(<CourseCatalog />);
    switchBoard("aqa");
    // The category is not board-specific, so it stays; level, subject and code would not.
    const aqa = forBoard("aqa").filter((c) => c.category === "yearly-solved-past-papers");
    expect(aqa.length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(screen.getByText(aqa.length ? countText("AQA", aqa.length) : "No sample courses for AQA")).toBeInTheDocument(),
    );
    for (const href of listed()) expect(aqa.map((course) => routes.course(course.slug))).toContain(href);
    expect(screen.queryByRole("button", { name: /Show only/ })).toBeNull();
  });
});

describe("course page", () => {
  async function renderCourse(slug: string) {
    nav.pathname = `/courses/${slug}`;
    return renderWithProviders(await CoursePage({ params: Promise.resolve({ course: slug }) } as PageProps<"/courses/[course]">));
  }

  it("shows the course in its board context, with a demo cart and no access granted", async () => {
    await renderCourse(SOLVING);
    const course = getCourse(SOLVING)!;
    expect(screen.getByRole("heading", { level: 1, name: course.title })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Yearly Solved Past Papers Video Courses" })).toHaveAttribute(
      "href",
      "/courses?category=yearly-solved-past-papers",
    );
    expect(document.querySelector(".ph__meta .tag--accent")).toHaveTextContent("Yearly Solved Past Papers Video Courses");
    expect(screen.getByRole("link", { name: "IGCSE" })).toHaveAttribute("href", "/boards/caie/igcse");
    expect(screen.getByText("Syllabus code", { selector: "dt" }).nextElementSibling).toHaveTextContent("0580");

    const access = screen.getByRole("complementary", { name: "Preview and access" });
    const cta = within(access).getByRole("button", { name: "Add to cart" });
    expect(cta).toBeEnabled();
    expect(cta).toHaveAccessibleDescription(/Demo checkout only.*no access is granted/);
    expect(within(access).getByRole("button", { name: "Save" })).toHaveAttribute("aria-pressed", "false");
    // Tests run in the fixture environment: a labelled sample price in US dollars (D2, Batch 5).
    expect(access.querySelector(".cdp__price")).toHaveTextContent("Price Sample$25.0025 US dollars, sample price");
    expect(access.textContent).not.toMatch(/XTS/);
    expect(within(access).getByText("Lesson counts and durations are sample values.")).toBeInTheDocument();
    expect(within(access).getByRole("link", { name: "Try the lesson player prototype" })).toHaveAttribute(
      "href",
      routes.coursePlayer(SOLVING),
    );
    expect(document.body.textContent).not.toMatch(INVENTED);
    // The only dollar amount on the page is the labelled sample price.
    expect(document.body.textContent?.match(/\$\d/g)).toEqual(["$2"]);
    expect(screen.getByText(/Lock icons are display only/)).toBeInTheDocument();

    // Related courses: listed ones only, the same subject's other categories first (the 0580 course with no category is never suggested).
    const related = screen.getByRole("heading", { level: 2, name: "Related courses" }).closest("section")!;
    expect(within(related).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/courses/caie-igcse-mathematics-0580-full-syllabus",
      "/courses/caie-igcse-mathematics-0580-topical-solved-past-papers",
      "/courses/caie-igcse-biology-0610-yearly-solved-past-papers",
    ]);
    expect(related.querySelector('a[href="/courses/caie-igcse-mathematics-0580-crash-course"]')).toBeNull();
  });

  it("expands sections, and only free previews can be played; locked lessons carry nothing to open", async () => {
    await renderCourse(SOLVING);
    const course = getCourse(SOLVING)!;
    const toggles = screen.getAllByRole("button", { name: /^Section \d+:/ });
    expect(toggles).toHaveLength(course.sections.length);
    expect(toggles[0]).toHaveAttribute("aria-expanded", "true");
    expect(toggles.slice(1).every((t) => t.getAttribute("aria-expanded") === "false")).toBe(true);
    // Closed panels are inert: nothing inside them is reachable.
    const closed = document.getElementById(toggles[1]!.getAttribute("aria-controls")!)!;
    expect(closed).toHaveAttribute("inert");

    fireEvent.click(screen.getByRole("button", { name: "Expand all sections" }));
    expect(toggles.every((t) => t.getAttribute("aria-expanded") === "true")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Collapse all sections" }));
    expect(toggles.every((t) => t.getAttribute("aria-expanded") === "false")).toBe(true);
    fireEvent.click(toggles[1]!);
    expect(toggles[1]).toHaveAttribute("aria-expanded", "true");

    const previews = courseLessons(course).filter((lesson) => lesson.preview);
    const buttons = screen.getAllByRole("button", { name: /^Preview: / });
    expect(buttons.map((b) => b.textContent)).toEqual(previews.map((lesson) => `Preview: ${lesson.title}`));
    const lockedRows = document.querySelectorAll('.ccur__lesson[data-access="locked"]');
    expect(lockedRows.length).toBe(courseLessons(course).length - previews.length);
    for (const row of lockedRows) {
      expect(row.querySelector("a, button")).toBeNull();
      expect(row).toHaveTextContent("Locked");
    }
    expect(document.body.innerHTML).not.toMatch(/\.mp4|\.vtt/);
  });

  it("says so when no demo is connected, and still offers the free previews", async () => {
    await renderCourse(NO_DEMO);
    expect(screen.getByText("No demo video is connected for this course yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Watch a free preview/ })).toBeInTheDocument();
  });

  it("is not found for an unknown course", async () => {
    await expect(CoursePage({ params: Promise.resolve({ course: "nope" }) } as PageProps<"/courses/[course]">)).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });

  it("moves a course address from before the owner's three categories for good (the player's with its query)", async () => {
    await expect(
      CoursePage({
        params: Promise.resolve({ course: "caie-igcse-mathematics-0580-past-paper-solving" }),
        searchParams: Promise.resolve({}),
      } as PageProps<"/courses/[course]">),
    ).rejects.toThrow(`NEXT_PERMANENT_REDIRECT /courses/${SOLVING}`);
    // The course page takes no query, so it reads none and stays built ahead.
    expect(readFileSync(resolve(import.meta.dirname, "../app/courses/[course]/page.tsx"), "utf8")).not.toMatch(/searchParams/);
    await expect(
      CoursePlayerPage({
        params: Promise.resolve({ course: "caie-igcse-mathematics-0580-past-paper-solving" }),
        searchParams: Promise.resolve({ lesson: "l3" }),
      } as PageProps<"/prototype/course-player/[course]">),
    ).rejects.toThrow(`NEXT_PERMANENT_REDIRECT /prototype/course-player/${SOLVING}?lesson=l3`);
  });

  it("keeps a course with no category yet open at its address, with no category crumb and no old name", async () => {
    await renderCourse(CRASH);
    const course = getCourse(CRASH)!;
    expect(course.category).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Physics 0625" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Courses"]);
    expect(document.querySelector(".ph__meta .tag--navy")).toHaveTextContent("Not in a course category yet");
    expect(document.querySelector(".cdp__cover .ccov__type")).toBeNull();
    expect(document.body.textContent).not.toMatch(/crash course|past paper solving|past-paper solving|past paper course/i);
  });

  it("opens the preview only on request, plays the chosen sample, and returns focus on close", async () => {
    mockMedia();
    await renderCourse(CRASH);
    const cover = screen.getByRole("button", { name: /^Preview this course/ });
    expect(document.querySelector("video")).toBeNull();
    cover.focus();
    fireEvent.click(cover);
    const dialog = await screen.findByRole("dialog", { name: "Course preview" });
    const video = await within(dialog).findByRole("group", { name: `Video player: ${SAMPLE_CLIPS["course-demo"].title}` });
    const element = video.querySelector("video")!;
    expect(element).toHaveAttribute("preload", "metadata");
    expect(element).not.toHaveAttribute("autoplay");
    // Opened by a click, so it starts once it can.
    withDuration(element, 30);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    const list = within(dialog).getByRole("list", { name: "Free sample videos" });
    const items = within(list).getAllByRole("button");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveAttribute("aria-current", "true");
    fireEvent.click(items[1]!);
    expect(await within(dialog).findByRole("group", { name: /^Video player: Reading the question/ })).toBeInTheDocument();
    expect(items[1]).toHaveAttribute("aria-current", "true");

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(cover).toHaveFocus());
  });
});

describe("video player", () => {
  const clip = SAMPLE_CLIPS["show-working"];

  it("never starts by itself, and plays, seeks, mutes and changes speed from the keyboard", () => {
    mockMedia();
    render(<VideoPlayer clip={clip} title="Showing your working" />);
    const player = screen.getByRole("group", { name: "Video player: Showing your working" });
    const video = player.querySelector("video")!;
    expect(video).toHaveAttribute("poster", clip.poster);
    expect(video.querySelector("track")).toHaveAttribute("kind", "captions");
    withDuration(video, 24);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    expect(player).not.toHaveAttribute("data-started");

    fireEvent.click(screen.getByRole("button", { name: "Play video: Showing your working" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    // Small frames drop the big Play button from here on, so it never covers the captions.
    expect(player).toHaveAttribute("data-started");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();

    const seek = screen.getByRole("slider", { name: "Seek" });
    fireEvent.keyDown(player, { key: "l" });
    expect(video.currentTime).toBe(10);
    fireEvent.keyDown(player, { key: "j" });
    fireEvent.keyDown(player, { key: "j" });
    expect(video.currentTime).toBe(0);
    fireEvent.change(seek, { target: { value: "12" } });
    expect(video.currentTime).toBe(12);

    fireEvent.keyDown(player, { key: "m" });
    expect(video.muted).toBe(true);
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();

    fireEvent.keyDown(player, { key: "c" });
    expect(screen.getByRole("button", { name: "Captions" })).toHaveAttribute("aria-pressed", "true");

    chooseOption(screen.getByRole("combobox", { name: "Playback speed" }), "1.5×");
    expect(video.playbackRate).toBe(1.5);
    // Keys on the speed control belong to it, not to the player's shortcuts (as with the native select).
    const speed = screen.getByRole("combobox", { name: "Playback speed" });
    fireEvent.keyDown(speed, { key: "j" });
    fireEvent.keyDown(speed, { key: "m" });
    expect(video.currentTime).toBe(12);
    expect(video.muted).toBe(true);
    // Preferences carry to the next video in this tab only.
    expect(JSON.parse(window.sessionStorage.getItem("pc_player_prefs")!)).toMatchObject({ muted: true, rate: 1.5, captions: true });

    fireEvent.keyDown(player, { key: " " });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("still resumes and plays when the clip loaded before the player mounted (a cached file)", () => {
    // React drops media events that fire before it attaches the element; the player replays them.
    mockMedia();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(HTMLMediaElement.HAVE_METADATA);
    vi.spyOn(HTMLMediaElement.prototype, "duration", "get").mockReturnValue(24);
    const setTime = vi.spyOn(HTMLMediaElement.prototype, "currentTime", "set").mockImplementation(() => undefined);
    render(<VideoPlayer clip={clip} title="Cached" playOnLoad startAt={9} />);
    expect(setTime).toHaveBeenCalledWith(9);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    // The real event arriving afterwards changes nothing.
    fireEvent.loadedMetadata(screen.getByRole("group", { name: "Video player: Cached" }).querySelector("video")!);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it("shows a retry when the video fails, and the end overlay when it ends", () => {
    mockMedia();
    render(<VideoPlayer clip={clip} title="Sample" endOverlay={<p>Up next</p>} />);
    const video = screen.getByRole("group", { name: "Video player: Sample" }).querySelector("video")!;
    fireEvent.error(video);
    expect(screen.getByRole("alert")).toHaveTextContent("This sample video couldn’t load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.ended(video);
    expect(screen.getByText("Up next")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });
});

describe("lesson player prototype", () => {
  async function renderPlayer(slug: string, lesson?: string) {
    nav.pathname = `/prototype/course-player/${slug}`;
    window.history.replaceState(null, "", nav.pathname);
    return renderWithProviders(
      await CoursePlayerPage({
        params: Promise.resolve({ course: slug }),
        searchParams: Promise.resolve(lesson ? { lesson } : {}),
      } as PageProps<"/prototype/course-player/[course]">),
    );
  }
  const stored = (slug: string) => JSON.parse(window.sessionStorage.getItem(PROGRESS_PREFIX + slug) ?? "null");

  it("opens the first lesson, loads no video until Play, and moves with Next and Previous", async () => {
    mockMedia();
    await renderPlayer(SOLVING);
    const lessons = courseLessons(getCourse(SOLVING)!);
    expect(screen.getByRole("heading", { level: 1, name: lessons[0]!.title })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Lesson 1 of ${lessons.length}$`), { selector: ".cpl-kicker" })).toBeInTheDocument();
    expect(document.querySelector("video")).toBeNull();
    expect(screen.getByText(/Every lesson opens here as if you had access/)).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?lesson=l1"));

    fireEvent.click(screen.getByRole("button", { name: `Next lesson: ${lessons[1]!.title}` }));
    expect(screen.getByRole("heading", { level: 1, name: lessons[1]!.title })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?lesson=l2"));
    expect(screen.getByRole("button", { name: `Previous lesson: ${lessons[0]!.title}` })).toHaveAttribute("aria-disabled", "false");

    const poster = screen.getByRole("button", { name: `Play lesson: ${lessons[1]!.title}` });
    poster.focus();
    fireEvent.click(poster);
    const player = await screen.findByRole("group", { name: `Video player: ${lessons[1]!.title}` });
    // The player replaces the focused poster, so it takes the focus (keyboard users stay in place).
    await waitFor(() => expect(player).toHaveFocus());
    withDuration(player.querySelector("video")!, 24);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);

    // Previous while playing: the next player starts, but focus stays on the button just used.
    const previous = screen.getByRole("button", { name: `Previous lesson: ${lessons[0]!.title}` });
    previous.focus();
    fireEvent.click(previous);
    const next = await screen.findByRole("group", { name: `Video player: ${lessons[0]!.title}` });
    withDuration(next.querySelector("video")!, 24);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
    // Now on the first lesson, Previous is unavailable but keeps the focus, and does nothing.
    expect(previous).toHaveFocus();
    expect(previous).toHaveAccessibleName("Previous lesson");
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(previous).toBeEnabled();
    fireEvent.click(previous);
    expect(screen.getByRole("heading", { level: 1, name: lessons[0]!.title })).toBeInTheDocument();
  });

  it("marks lessons complete (by hand, or once most of the video has played) and keeps progress in this tab", async () => {
    mockMedia();
    await renderPlayer(SOLVING, "l2");
    const total = courseLessons(getCourse(SOLVING)!).length;
    const progress = screen.getByRole("progressbar", { name: "Course progress" });
    expect(progress).toHaveAttribute("aria-valuetext", `0 of ${total} lessons complete`);

    fireEvent.click(screen.getByRole("checkbox", { name: "Lesson complete" }));
    expect(progress).toHaveAttribute("aria-valuetext", `1 of ${total} lessons complete`);
    expect(stored(SOLVING).completed).toEqual(["l2"]);
    const sidebar = screen.getByRole("complementary", { name: "Course content" });
    expect(within(sidebar).getByRole("checkbox", { name: "Lesson 2 complete" })).toBeChecked();

    // Seeking to the end doesn't complete a lesson; playing most of it (WATCHED_SHARE) does.
    fireEvent.click(within(sidebar).getByRole("button", { name: /^1\. / }));
    fireEvent.click(screen.getByRole("button", { name: /^Play lesson/ }));
    const video = (await screen.findByRole("group", { name: /^Video player:/ })).querySelector("video")!;
    withDuration(video, 24);
    video.currentTime = 23.5;
    fireEvent.timeUpdate(video);
    fireEvent.ended(video);
    expect(stored(SOLVING).completed).toEqual(["l2"]);
    video.currentTime = 0;
    fireEvent.play(video);
    for (let at = 0; at <= 22; at += 0.5) {
      video.currentTime = at;
      fireEvent.timeUpdate(video);
    }
    expect(stored(SOLVING).completed).toEqual(["l2", "l1"]);
    expect(stored(SOLVING).last).toBe("l1");
  });

  it("resumes where the learner left off in this tab", async () => {
    window.sessionStorage.setItem(PROGRESS_PREFIX + CRASH, JSON.stringify({ completed: [], last: "l3", positions: { l3: 9 }, notes: {} }));
    await renderPlayer(CRASH);
    const lesson = courseLessons(getCourse(CRASH)!)[2]!;
    expect(screen.getByRole("heading", { level: 1, name: lesson.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Resume from 0:09: ${lesson.title}` })).toBeInTheDocument();

    // The "Resumed at" notice covers the picture, so it leaves after a few seconds, unless focused.
    mockMedia();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.click(screen.getByRole("button", { name: `Resume from 0:09: ${lesson.title}` }));
      const startOver = await screen.findByRole("button", { name: "Start over" });
      startOver.focus();
      act(() => vi.advanceTimersByTime(8000));
      expect(startOver).toBeInTheDocument();
      act(() => startOver.blur());
      expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows practice and reading lessons as tasks with links, never as a fake video", async () => {
    await renderPlayer(SOLVING);
    const course = getCourse(SOLVING)!;
    const practice = courseLessons(course).find((lesson) => lesson.type === "practice" && lesson.paper)!;
    const sidebar = screen.getByRole("complementary", { name: "Course content" });
    const sectionIndex = course.sections.findIndex((section) => section.lessons.includes(practice));
    fireEvent.click(within(sidebar).getAllByRole("button", { name: /^Section \d+:/ })[sectionIndex]!);
    const number = courseLessons(course).indexOf(practice) + 1;
    fireEvent.click(within(sidebar).getByRole("button", { name: `${number}. ${practice.title}, Practice` }));
    expect(screen.getByRole("heading", { level: 1, name: practice.title })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Play lesson/ })).toBeNull();
    const paperLink = screen.getAllByRole("link", { name: new RegExp(practice.paper!.label) })[0]!;
    expect(paperLink).toHaveAttribute("href", routes.paper("caie", "igcse", "mathematics-0580", practice.paper!.item));
  });

  it("switches tabs from the keyboard and saves timestamped notes", async () => {
    await renderPlayer(SOLVING, "l1");
    const tabs = screen.getByRole("tablist", { name: "Lesson details" });
    const overview = within(tabs).getByRole("tab", { name: "Overview" });
    expect(overview).toHaveAttribute("aria-selected", "true");
    overview.focus();
    fireEvent.keyDown(overview, { key: "ArrowRight" });
    const notesTab = within(tabs).getByRole("tab", { name: "Notes" });
    expect(notesTab).toHaveAttribute("aria-selected", "true");
    expect(notesTab).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Notes");

    const field = screen.getByLabelText("Add a note at 0:00");
    expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
    fireEvent.change(field, { target: { value: "Check the units" } });
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Check the units")).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: "Notes (1)" })).toBeInTheDocument();
    expect(stored(SOLVING).notes.l1).toEqual([expect.objectContaining({ at: 0, text: "Check the units" })]);
    fireEvent.click(screen.getByRole("button", { name: "Delete note at 0:00" }));
    expect(screen.queryByText("Check the units")).toBeNull();

    fireEvent.keyDown(within(tabs).getByRole("tab", { name: "Notes" }), { key: "End" });
    expect(within(tabs).getByRole("tab", { name: "Transcript" })).toHaveFocus();
    expect(within(tabs).getByRole("tab", { name: "Transcript" })).toHaveAttribute("aria-selected", "true");
  });

  it("reads the clip's captions as a transcript, and a line plays from there", async () => {
    mockMedia();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(COMMAND_WORDS_VTT)));
    await renderPlayer(SOLVING, "l1");
    fireEvent.click(screen.getByRole("tab", { name: "Transcript" }));
    const line = await screen.findByRole("button", { name: /^0:04 State means/ });
    expect(fetch).toHaveBeenCalledWith(SAMPLE_CLIPS["command-words"].captions);
    fireEvent.click(line);
    const video = (await screen.findByRole("group", { name: /^Video player:/ })).querySelector("video")!;
    withDuration(video, 24);
    expect(video.currentTime).toBe(4);
    expect(screen.getByText("Resumed at 0:04")).toBeInTheDocument();
  });

  it("lists resources for the lesson and the subject", async () => {
    await renderPlayer(CRASH, "l4");
    fireEvent.click(screen.getByRole("tab", { name: "Resources" }));
    const panel = screen.getByRole("tabpanel");
    const lesson = courseLessons(getCourse(CRASH)!)[3]!;
    expect(lesson.topicSlug).toBeDefined();
    expect(within(panel).getByRole("link", { name: /Past-paper questions on this topic/ })).toHaveAttribute(
      "href",
      routes.topic("caie", "igcse", "physics-0625", lesson.topicSlug!),
    );
    expect(within(panel).getByRole("link", { name: /Physics past papers/ })).toHaveAttribute(
      "href",
      routes.pastPapers("caie", "igcse", "physics-0625"),
    );
  });

  it("ignores an unknown lesson in the URL and is not found for an unknown course", async () => {
    await renderPlayer(SOLVING, "l999");
    expect(screen.getByText(/Lesson 1 of \d+$/, { selector: ".cpl-kicker" })).toBeInTheDocument();
    await expect(
      CoursePlayerPage({
        params: Promise.resolve({ course: "nope" }),
        searchParams: Promise.resolve({}),
      } as PageProps<"/prototype/course-player/[course]">),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("route stylesheet keeps Tailwind's layer order and uses theme tokens only", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/prototype/course-player/[course]/player.css"), "utf8");
    const order = css.indexOf("@layer theme, base, components, utilities;");
    expect(order).toBeGreaterThanOrEqual(0);
    expect(order).toBeLessThan(css.indexOf("@layer components {"));
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("progress store", () => {
  it("survives junk in storage", async () => {
    window.sessionStorage.setItem(PROGRESS_PREFIX + SOLVING, "{not json");
    nav.pathname = `/prototype/course-player/${SOLVING}`;
    renderWithProviders(
      await CoursePlayerPage({
        params: Promise.resolve({ course: SOLVING }),
        searchParams: Promise.resolve({}),
      } as PageProps<"/prototype/course-player/[course]">),
    );
    expect(screen.getByRole("progressbar", { name: "Course progress" })).toHaveAttribute("aria-valuenow", "0");
    act(() => {
      fireEvent.click(screen.getByRole("checkbox", { name: "Lesson complete" }));
    });
    expect(JSON.parse(window.sessionStorage.getItem(PROGRESS_PREFIX + SOLVING)!).completed).toEqual(["l1"]);
  });
});
