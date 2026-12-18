import { SAMPLE_CLIPS } from "@/data/course-model";
import {
  VIDEOS,
  getVideo,
  papersWithVideos,
  videoForLesson,
  videoForQuestion,
  videoForTopic,
  videosForPaper,
} from "@/data/video/catalog";
import { chapterEnd, chapterForQuestion, chapterIndexAt, chapterIssues, coveredQuestions, questionsText, type VideoChapter, type VideoResource } from "@/data/video/model";
import { catalogIssues, videoIssues } from "@/data/video/validate";
import { VideoStudy } from "@/components/video-learning/video-study";
import { ASSISTANT_WIDTH } from "@/components/workspace/assistant/assistant-panel";
import { pickFromWatch, SOLUTION_WIDTH } from "@/components/workspace/solution/pick";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { questionVideos } from "@/data/video/model";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
import { videoEntry, type LibraryContext } from "@/lib/library/sources";
import { videoAccess, type VideoViewer } from "@/lib/video/access";
import { addWatched, isPlaybackStep, isWatched, resumePoint, videoRecords, WATCHED_SHARE, type VideoRecord } from "@/lib/video/progress";
import { mergeViewing } from "@/lib/video/tracker";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/physics-0625/past-papers/2025-mj-22",
}));

const SRC = join(__dirname, "..");
const PUBLIC = join(__dirname, "..", "..", "public");
const PHYSICS = "caie/igcse/physics-0625";
const BIOLOGY = "caie/igcse/biology-0610";

/** The real length of an MP4 file, from its movie header (`mvhd`): duration / timescale. */
function mp4Seconds(file: string): number {
  const buffer = readFileSync(file);
  const at = buffer.indexOf("mvhd");
  if (at < 0) throw new Error(`${file} has no mvhd box`);
  const version = buffer[at + 4];
  const body = at + 8; // after "mvhd", version (1) and flags (3)
  if (version === 1) return Number(buffer.readBigUInt64BE(body + 20)) / buffer.readUInt32BE(body + 16);
  return buffer.readUInt32BE(body + 12) / buffer.readUInt32BE(body + 8);
}

const ch = (id: string, start: number, end?: number): VideoChapter => ({ id, title: id, start, ...(end === undefined ? {} : { end }) });

describe("1B.6A: video chapters", () => {
  it("accept an ordered list inside the video", () => {
    expect(chapterIssues([ch("a", 0), ch("b", 5, 9), ch("c", 12)], 30)).toEqual([]);
  });

  it("reject unordered, duplicate, malformed and out-of-range chapters", () => {
    const issues = (chapters: VideoChapter[], duration = 30) => chapterIssues(chapters, duration).join(" | ");
    expect(issues([ch("a", 5), ch("b", 2)])).toMatch(/starts before or with the chapter before it/);
    expect(issues([ch("a", 0), ch("a", 4)])).toMatch(/used twice/);
    expect(issues([ch("A b", 0)])).toMatch(/lower-case letters/);
    expect(issues([ch("a", 0), ch("b", 30)])).toMatch(/at or after the end of the video/);
    expect(issues([ch("a", 0, 31)])).toMatch(/ends after the video/);
    expect(issues([ch("a", 4, 3)])).toMatch(/ends before it starts/);
    expect(issues([ch("a", 0, 8), ch("b", 6)])).toMatch(/runs into the next chapter/);
    expect(issues([ch("a", -1)])).toMatch(/0 or later/);
    expect(issues([{ id: "a", title: " ", start: 0 }])).toMatch(/no title/);
    expect(chapterIssues([ch("a", 0)], Number.NaN)).toEqual(["The video has no length."]);
  });

  it("find the chapter playing at a time, gaps and the very end included", () => {
    const chapters = [ch("a", 2), ch("b", 5, 9), ch("c", 12)];
    expect(chapterIndexAt(chapters, 0, 30)).toBe(-1);
    expect(chapterIndexAt(chapters, 2, 30)).toBe(0);
    expect(chapterIndexAt(chapters, 8.9, 30)).toBe(1);
    expect(chapterIndexAt(chapters, 10, 30)).toBe(-1);
    expect(chapterIndexAt(chapters, 29.9, 30)).toBe(2);
    expect(chapterIndexAt(chapters, 30, 30)).toBe(2);
    expect(chapterEnd(chapters, 0, 30)).toBe(5);
    expect(chapterEnd(chapters, 1, 30)).toBe(9);
    expect(chapterEnd(chapters, 2, 30)).toBe(30);
  });

  it("name the questions a video covers", () => {
    expect(questionsText([3])).toBe("Question 3");
    expect(questionsText([1, 2, 3, 4, 5])).toBe("Questions 1–5");
    expect(questionsText([6, 7])).toBe("Questions 6 and 7");
    expect(questionsText([1, 4, 9])).toBe("Questions 1, 4 and 9");
    expect(questionsText([])).toBe("");
  });
});

describe("1B.6A: the sample video catalog", () => {
  it("passes every reference check (papers, questions, topics, note sections, decks, lessons)", async () => {
    expect(await catalogIssues(VIDEOS)).toEqual([]);
  });

  it("uses only the synthetic sample clips, at their real lengths, with chapters inside them", () => {
    for (const [id, clip] of Object.entries(SAMPLE_CLIPS)) {
      expect(Math.abs(mp4Seconds(join(PUBLIC, clip.src)) - clip.durationSec), id).toBeLessThan(0.5);
    }
    for (const video of VIDEOS) {
      const real = mp4Seconds(join(PUBLIC, SAMPLE_CLIPS[video.media].src));
      expect(video.thumbnail).toBe(SAMPLE_CLIPS[video.media].poster);
      expect(video.captions).toBe(SAMPLE_CLIPS[video.media].captions);
      expect(video.editorial).toMatchObject({ status: "synthetic", presenter: null, reviewer: null, publishedAt: null, previewAllowance: null });
      for (const [index, chapter] of video.chapters.entries()) {
        expect(chapter.start, `${video.id} ${chapter.id}`).toBeLessThan(real);
        expect(chapterEnd(video.chapters, index, video.durationSec), `${video.id} ${chapter.id}`).toBeLessThanOrEqual(real + 0.01);
      }
    }
  });

  it("covers both sample subjects, every video kind but a course-only one, and leaves one topic without a video", () => {
    expect(new Set(VIDEOS.map((video) => video.subjectKey))).toEqual(new Set([PHYSICS, BIOLOGY]));
    expect(new Set(VIDEOS.map((video) => video.kind))).toEqual(new Set(["paper-solution", "question-explanation", "topic-revision"]));
    expect(videoForTopic(BIOLOGY, "biology.movement-in-and-out-of-cells")).toBeNull();
    expect(new Set(VIDEOS.map((video) => video.id)).size).toBe(VIDEOS.length);
  });

  it("maps papers, questions, topics and lessons by stable ids only", () => {
    expect([...papersWithVideos(PHYSICS)].sort()).toEqual(["2023-mj-43", "2024-mj-42", "2025-mj-22"]);
    expect([...papersWithVideos(BIOLOGY)]).toEqual(["2026-mj-21"]);
    expect(videosForPaper(PHYSICS, "2025-mj-21")).toEqual([]);
    expect(videosForPaper(PHYSICS, "2024-mj-42").map((video) => video.question?.number)).toEqual([6, 7]);

    // A multiple-choice question opens its chapter of the paper's video.
    expect(videoForQuestion(`${PHYSICS}/2025-mj-22#3`)).toMatchObject({ video: { id: `vid:${PHYSICS}:2025-mj-22` }, chapterId: "q3" });
    expect(videoForQuestion(`${PHYSICS}/2025-mj-22#6`)).toBeNull();
    // A written question opens its own video from the start.
    expect(videoForQuestion("tq:physics.thermal-physics:02")).toMatchObject({ video: { id: `vid:${PHYSICS}:2024-mj-42:q6` }, chapterId: null });
    expect(videoForQuestion("tq:physics.motion:01")).toBeNull();

    expect(videoForTopic(PHYSICS, "physics.motion")?.chapters.filter((chapter) => chapter.noteSection).map((chapter) => chapter.noteSection)).toEqual([
      "speed-and-velocity",
      "acceleration",
      "motion-graphs",
    ]);
    expect(videoForLesson("caie-igcse-physics-0625-crash-course", "l3")?.id).toBe(`vid:${PHYSICS}:topic:physics.motion`);
    expect(videoForLesson("caie-igcse-physics-0625-crash-course", "l4")).toBeNull();
    expect(videoForLesson("caie-igcse-biology-0610-yearly-solved-past-papers", "l8")?.id).toBe(`vid:${BIOLOGY}:2026-mj-21`);
    expect(getVideo("vid:nope")).toBeNull();

    const paper = getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
    expect(chapterForQuestion(paper, { paper: "2025-mj-22", number: 4 })?.id).toBe("q4");
    expect(chapterForQuestion(paper, { id: `${PHYSICS}/2025-mj-22#5` })?.id).toBe("q5");
    expect(chapterForQuestion(paper, { paper: "2025-mj-22", number: 9 })).toBeNull();
    expect(questionsText(coveredQuestions(paper))).toBe("Questions 1–5");
  });

  it("catches broken references instead of letting a student meet them", async () => {
    const base = getVideo(`vid:${PHYSICS}:topic:physics.motion`)!;
    const broken: VideoResource = {
      ...base,
      paper: { item: "2031-mj-99" },
      chapters: [
        { ...base.chapters[0]!, question: { paper: "2025-mj-22", number: 2, mcqId: `${PHYSICS}/2025-mj-22#3` } },
        { ...base.chapters[1]!, noteSection: "no-such-section" },
        { ...base.chapters[2]!, topic: { topicId: "physics.motion", subtopicId: "physics.motion.nope" } },
        { ...base.chapters[3]!, end: 40 },
      ],
      access: [{ kind: "course", course: "caie-igcse-physics-0625-crash-course", lesson: "l9" }, { kind: "pro", feature: "solving-videos" }],
      related: { deck: "deck:nope", questions: ["tq:nope"] },
    };
    const issues = (await videoIssues(broken)).join("\n");
    expect(issues).toMatch(/unknown paper 2031-mj-99/);
    expect(issues).toMatch(/question paper 2025-mj-22 is not the video's paper/);
    const paper = getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
    const misnumbered = { ...paper, chapters: paper.chapters.map((chapter, i) => (i === 1 ? { ...chapter, question: { ...chapter.question!, mcqId: `${PHYSICS}/2025-mj-22#3` } } : chapter)) };
    expect((await videoIssues(misnumbered)).join("\n")).toMatch(/is question 3, not 2/);
    expect(issues).toMatch(/unknown note section no-such-section/);
    expect(issues).toMatch(/unknown subtopic physics.motion.nope/);
    expect(issues).toMatch(/ends after the video/);
    expect(issues).toMatch(/course route .* is not one of its lessons/);
    expect(issues).toMatch(/Pro route solving-videos does not fit a topic-revision/);
    expect(issues).toMatch(/unknown deck/);
    expect(issues).toMatch(/unknown related question tq:nope/);
    expect(await catalogIssues([base, base])).toContain(`${base.id}: duplicate id`);
  });

  it("keep the model and catalog free of fixtures, media and the player", () => {
    for (const file of ["data/video/model.ts", "data/video/catalog.ts"]) {
      const imports = [...readFileSync(join(SRC, file), "utf8").matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
      expect(imports.every((path) => path === "../course-model" || path === "./model"), `${file}: ${imports.join(", ")}`).toBe(true);
    }
  });
});

/* ---------- Access, progress and where videos open (1B.6B–E) ---------- */

const viewer = (accessState: VideoViewer["accessState"], options: { signedIn?: boolean; purchased?: string[] } = {}): VideoViewer => ({
  signedIn: options.signedIn ?? true,
  accessState,
  purchased: new Set(options.purchased ?? []),
  proIncluded: new Set(),
});

describe("video access", () => {
  const paper = () => getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
  const biology = () => getVideo(`vid:${BIOLOGY}:2026-mj-21`)!;

  it("opens Pro videos only while a pass runs, never for guests, and keeps a bought course apart from Pro", () => {
    expect(videoAccess(paper(), null)).toEqual({ status: "checking" });
    // No plan is named while Go, Plus, Pro and Ultra inclusions are unconfirmed (owner brief, 14 Dec 2026).
    expect(videoAccess(paper(), viewer("free", { signedIn: false }))).toMatchObject({ status: "locked", reason: "guest", label: "Student Plan", pro: true, feature: "solving-videos" });
    expect(videoAccess(paper(), viewer("free"))).toMatchObject({ status: "locked", reason: "free", label: "Student Plan" });
    expect(videoAccess(paper(), viewer("active"))).toMatchObject({ status: "open", source: "pro", label: "Included with your plan" });
    expect(videoAccess(paper(), viewer("expiring"))).toMatchObject({ status: "open", source: "pro" });
    expect(videoAccess(paper(), viewer("expired"))).toMatchObject({ status: "locked", reason: "expired", label: "Plan ended" });
    // Also a lesson of a separately sold course: bought, it opens without Pro and outlasts it.
    const course = biology().lessons[0]!.course;
    expect(videoAccess(biology(), viewer("expired", { purchased: [course] }))).toMatchObject({ status: "open", source: "purchase", label: "In your course" });
    expect(videoAccess(biology(), viewer("free"))).toMatchObject({ status: "locked", course, pro: true });
    // A course-only lesson never claims to be Pro.
    const courseOnly = { ...biology(), access: biology().access.filter((route) => route.kind === "course") };
    expect(videoAccess(courseOnly, viewer("active"))).toMatchObject({ status: "locked", label: "Course lesson", pro: false });
    expect(videoAccess({ ...paper(), availability: "withdrawn" as const }, viewer("active"))).toMatchObject({ status: "unavailable" });
  });
});

describe("watched time", () => {
  it("counts playback, not seeks, and needs WATCHED_SHARE of the video to complete it", () => {
    expect(isPlaybackStep(0.5, 0.25)).toBe(true);
    expect(isPlaybackStep(0.5, 0)).toBe(true); // timer jitter
    expect(isPlaybackStep(20, 0.25)).toBe(false); // a seek
    expect(isPlaybackStep(-2, 1)).toBe(false); // backwards
    expect(isPlaybackStep(1.9, 1)).toBe(true); // 2× speed
    expect(addWatched([[0, 5]], 5.1, 8)).toEqual([[0, 8]]);
    expect(addWatched([[0, 5]], 10, 12)).toEqual([
      [0, 5],
      [10, 12],
    ]);
    expect(isWatched([[0, 30 * WATCHED_SHARE + 0.1]], 0, 30)).toBe(true);
    expect(isWatched([[0, 20]], 0, 30)).toBe(false);
    expect(resumePoint({ position: 29, duration: 30 })).toBe(0);
    expect(resumePoint({ position: 12, duration: 30 })).toBe(12);
  });

  it("merges viewings into one record per video: chapters from coverage, completion sticks, a new version starts over", () => {
    const video = getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
    const base = { owner: "guest", video, position: 0, duration: 30, chapter: null, source: "pro" as const, surface: "paper" as const, href: "/boards/x", now: 1 };
    // Seeking to the end: the position moves, nothing counts as watched.
    const seeked = mergeViewing(null, { ...base, ranges: [[29.5, 30]], position: 29.5 });
    expect(seeked.complete).toBe(false);
    expect(seeked.chapters).toEqual([]);
    const half = mergeViewing(seeked, { ...base, ranges: [[12, 26]], position: 26, now: 2 });
    expect(half.chapters).toEqual(["q3", "q4"]);
    expect(half.complete).toBe(false);
    const all = mergeViewing(half, { ...base, ranges: [[0, 12], [26, 29.5]], position: 0, now: 3 });
    expect(all.complete).toBe(true);
    expect(all.chapters).toHaveLength(5);
    expect(mergeViewing(all, { ...base, ranges: [], position: 4, now: 4 }).complete).toBe(true);
    const newer = mergeViewing(all, { ...base, video: { ...video, version: "sample-2" }, ranges: [[0, 3]], position: 3, now: 5 });
    expect(newer).toMatchObject({ complete: false, version: "sample-2", chapters: [] });
  });
});

describe("where a question's video opens", () => {
  it("maps questions by their stable ids only: a question's own video first, else its paper video chapter", () => {
    const map = questionVideos(VIDEOS);
    expect(map.get(`${PHYSICS}/2025-mj-22#3`)).toMatchObject({ video: { id: `vid:${PHYSICS}:2025-mj-22` }, chapterId: "q3" });
    expect(map.get("tq:physics.thermal-physics:02")).toMatchObject({ video: { id: `vid:${PHYSICS}:2024-mj-42:q6` }, chapterId: null });
    expect(map.get(`${PHYSICS}/2025-mj-22#40`)).toBeUndefined();
    expect(questionVideos(VIDEOS.map((video) => ({ ...video, availability: "withdrawn" as const }))).size).toBe(0);
  });

  it("opens the reader's solution panel where a link asks, and otherwise at the first video", () => {
    const paper = videosForPaper(PHYSICS, "2025-mj-22");
    expect(pickFromWatch(paper, "q3")).toEqual({ videoId: `vid:${PHYSICS}:2025-mj-22`, chapterId: "q3" });
    expect(pickFromWatch(paper, "1")).toEqual({ videoId: `vid:${PHYSICS}:2025-mj-22`, chapterId: null });
    expect(pickFromWatch(paper, "q99")).toEqual({ videoId: `vid:${PHYSICS}:2025-mj-22`, chapterId: null });
    expect(pickFromWatch(videosForPaper(PHYSICS, "2024-mj-42"), "q7")).toEqual({ videoId: `vid:${PHYSICS}:2024-mj-42:q7`, chapterId: null });
    expect(pickFromWatch([], "q3")).toBeNull();
  });

  it("takes the assistant's place at the assistant's width, so the reader's toolbar fits the same", () => {
    expect(SOLUTION_WIDTH).toBe(ASSISTANT_WIDTH);
  });
});

describe("the study panel", () => {
  const paper = () => getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
  const signIn = (access: string) => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access }));
  };

  it("shows a poster and chapters, and requests no media or captions before Play", async () => {
    signIn("active");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { container } = render(<VideoStudy video={paper()} chapterId="q3" surface="paper" href="/boards/x?watch=q3" from="/boards/x" />);
    expect(await screen.findByRole("button", { name: /^Play from Question 3 · 0:12/ })).toBeInTheDocument();
    expect(screen.getByText("Starts at")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Question \d, 0:\d\d to 0:\d\d$/ })).toHaveLength(5);
    expect(container.querySelector("video, track, source")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("locks Pro videos for guests and ended passes, with the way on and the chapter titles still listed", async () => {
    const { unmount } = render(<VideoStudy video={paper()} surface="paper" href="/boards/x" from="/boards/x" />);
    expect(await screen.findByText(/part of a Student Plan, which belongs to an account/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in?next=%2Fboards%2Fx");
    expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
    expect(screen.getByText("Question 5")).toBeInTheDocument();
    unmount();
    signIn("expired");
    render(<VideoStudy video={paper()} surface="paper" href="/boards/x" from="/boards/x" />);
    expect(await screen.findByText(/Student Plan has ended/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    await waitFor(() => expect(document.querySelector("video")).toBeNull());
  });

  it("lets a chapter set where Play starts without playing", async () => {
    signIn("active");
    render(<VideoStudy video={paper()} surface="paper" href="/boards/x" from="/boards/x" />);
    fireEvent.click(await screen.findByRole("button", { name: "Question 4, 0:19 to 0:26" }));
    expect(screen.getByRole("button", { name: /^Play from Question 4 · 0:19/ })).toBeInTheDocument();
    expect(document.querySelector("video")).toBeNull();
  });
});

describe("video history in My Library", () => {
  const catalog = buildLibraryCatalog();
  const ctx = (accessState: VideoViewer["accessState"]): LibraryContext => ({ owner: "guest", sample: false, accessState, catalog, from: "/learn/library" });
  const record = (change: Partial<VideoRecord> = {}): VideoRecord => {
    const video = getVideo(`vid:${PHYSICS}:2025-mj-22`)!;
    return {
      owner: "guest",
      id: video.id,
      updatedAt: 1,
      version: video.version,
      subjectKey: video.subjectKey,
      kind: video.kind,
      title: video.title,
      position: 14,
      duration: 30,
      watched: [[12, 20]],
      chapters: ["q3"],
      chapter: "q3",
      complete: false,
      source: "pro",
      surface: "question",
      href: "/boards/caie/igcse/physics-0625/past-papers/2025-mj-22?watch=q3",
      ...change,
    };
  };

  it("lists one entry per video that resumes where it was watched, and keeps history when Pro ends", () => {
    const open = videoEntry(ctx("active"), record(), viewer("active"));
    expect(open).toMatchObject({ key: `video:vid:${PHYSICS}:2025-mj-22`, type: "video", kindLabel: "Paper solution", done: false });
    expect(open.action).toEqual({ label: "Resume explanation", href: record().href });
    expect(open.progress?.text).toBe("1 of 5 chapters watched · stopped at 0:14");
    expect(open.access).toMatchObject({ status: "open", label: "Included with your plan" });
    const ended = videoEntry(ctx("expired"), record(), viewer("expired"));
    expect(ended.access).toMatchObject({ status: "pro-locked", label: "Plan ended" });
    expect(ended.secondary?.label).toMatch(/^See (the \w+ plan|Student Plans)$/);
    expect(videoEntry(ctx("active"), record({ complete: true, surface: "topic" }), viewer("active")).action?.label).toBe("Watch again");
    expect(videoEntry(ctx("active"), record({ id: "vid:gone" }), viewer("active"))).toMatchObject({ action: null, access: { status: "unavailable" } });
  });

  it("keeps video progress in this tab, parsed defensively", () => {
    videoRecords.update("guest", "vid:x", () => record({ id: "vid:x" }));
    expect(videoRecords.get("guest", "vid:x")).toMatchObject({ position: 14, chapters: ["q3"] });
    expect(videoRecords.parse(JSON.stringify({ v: 1, items: [{ ...record(), watched: "all" }, record({ id: "vid:y" })] })).map((item) => item.id)).toEqual(["vid:y"]);
    expect(videoRecords.parse("not json")).toEqual([]);
  });
});
