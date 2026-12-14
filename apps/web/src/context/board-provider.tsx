"use client";

import {
  BOARD_STORAGE_KEY,
  DEFAULT_BOARD_SLUG,
  getBoardBySlug,
  isBoardSlug,
  type BoardSlug,
  type ExamBoardCandidate,
} from "@/data/boards";
import { getQualification } from "@/data/curriculum";
import { boardScopedSwitchHref, boardSwitchHref } from "@/lib/board-switch";
import { routes } from "@/lib/routes";
import { useParams, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

interface BoardContextValue {
  /**
   * The chosen board, or null when the student has not chosen one yet (no board in the URL and none
   * remembered). Board-specific surfaces show a board prompt instead of content while it is null; the
   * site never silently picks a board (owner brief, 14 Dec 2026).
   */
  selectedBoard: ExamBoardCandidate | null;
  selectedBoardSlug: BoardSlug | null;
  /**
   * False only while the remembered board cannot be read yet (the server render and hydration off
   * board routes). Board-specific surfaces render a quiet placeholder then, never the board prompt,
   * so a returning student does not see "Choose your exam board" flash before their board.
   */
  boardKnown: boolean;
  /**
   * Routing fallbacks for code that must build a link before a board is chosen. Never shown as the
   * student's board: read `selectedBoard` for anything a student sees.
   */
  board: ExamBoardCandidate;
  boardSlug: BoardSlug;
  hasExplicitSelection: boolean;
  /** True on /boards/[board]/… routes, where the URL decides the board. */
  isBoardRoute: boolean;
  /** Remember a board without navigating (homepage picker, search result clicks). */
  setBoardSlug: (slug: BoardSlug) => void;
  /** Remember a board and, on a board route, move to the same place on the new board. */
  switchBoard: (slug: BoardSlug) => void;
}

const BoardContext = createContext<BoardContextValue | null>(null);
const BOARD_EVENT = "pc:board-change";
export const RECENT_QUALIFICATIONS_KEY = "pc_recent_qualifications";

function subscribeStorage(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === BOARD_STORAGE_KEY ||
      event.key === RECENT_QUALIFICATIONS_KEY ||
      event.key === null
    ) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(BOARD_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(BOARD_EVENT, callback);
  };
}

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    // Restricted storage environment
    return "";
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Non-fatal in storage-restricted modes
  }
  window.dispatchEvent(new Event(BOARD_EVENT));
}

function getBoardSnapshot(): string {
  const saved = readStorage(BOARD_STORAGE_KEY);
  return isBoardSlug(saved) ? saved : "";
}

function getRecentSnapshot(): string {
  return readStorage(RECENT_QUALIFICATIONS_KEY);
}

function getServerSnapshot(): string {
  return "";
}

/** The board snapshot on the server and during hydration: not known yet (see `boardKnown`). */
const PENDING = "\u0000pending";
function getBoardServerSnapshot(): string {
  return PENDING;
}

function parseRecent(raw: string): Partial<Record<BoardSlug, string>> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const result: Partial<Record<BoardSlug, string>> = {};
    for (const [board, qualification] of Object.entries(parsed)) {
      if (
        isBoardSlug(board) &&
        typeof qualification === "string" &&
        getQualification(board, qualification)
      ) {
        result[board] = qualification;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function useRouteContext(): { urlBoard: BoardSlug | null; urlQualification: string | null } {
  const params = useParams<{ board?: string; qualification?: string }>();
  const urlBoard = isBoardSlug(params?.board) ? params.board : null;
  const urlQualification =
    urlBoard &&
    typeof params?.qualification === "string" &&
    getQualification(urlBoard, params.qualification)
      ? params.qualification
      : null;
  return { urlBoard, urlQualification };
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { urlBoard, urlQualification } = useRouteContext();
  const storedRaw = useSyncExternalStore(subscribeStorage, getBoardSnapshot, getBoardServerSnapshot);
  const storedSlug = storedRaw === PENDING ? "" : storedRaw;

  // The URL wins on board routes, so deep links and refreshes render the right board on the
  // server, with no switch after hydration. Elsewhere the last remembered board applies; with
  // neither, no board is chosen (never a silent default).
  const selectedBoardSlug: BoardSlug | null = urlBoard ?? (isBoardSlug(storedSlug) ? storedSlug : null);
  const boardKnown = urlBoard !== null || storedRaw !== PENDING;
  const boardSlug: BoardSlug = selectedBoardSlug ?? DEFAULT_BOARD_SLUG;
  const hasExplicitSelection = selectedBoardSlug !== null;

  // Remember the board (and qualification) a student is browsing.
  useEffect(() => {
    if (urlBoard && urlBoard !== getBoardSnapshot()) {
      writeStorage(BOARD_STORAGE_KEY, urlBoard);
    }
    if (urlBoard && urlQualification) {
      const recent = parseRecent(getRecentSnapshot());
      if (recent[urlBoard] !== urlQualification) {
        writeStorage(
          RECENT_QUALIFICATIONS_KEY,
          JSON.stringify({ ...recent, [urlBoard]: urlQualification }),
        );
      }
    }
  }, [urlBoard, urlQualification]);

  const setBoardSlug = useCallback((slug: BoardSlug) => {
    writeStorage(BOARD_STORAGE_KEY, slug);
  }, []);

  const switchBoard = useCallback(
    (slug: BoardSlug) => {
      const previous = urlBoard ?? (isBoardSlug(getBoardSnapshot()) ? getBoardSnapshot() : null);
      writeStorage(BOARD_STORAGE_KEY, slug);
      if (slug === previous) return;
      if (urlBoard) {
        // Stay on the same kind of page (past papers, topical papers, notes…) and keep the
        // qualification when the new board offers one with the same slug (e.g. GCSE).
        router.push(boardSwitchHref(window.location.pathname, slug));
        return;
      }
      // A board-scoped listing off the board routes (the shop, courses, search, plans): stay on it,
      // drop the level, subject and code chosen for the old board, and record the new board in the URL.
      const next = boardScopedSwitchHref(window.location.pathname, window.location.search, slug);
      if (next) router.push(next, { scroll: false });
    },
    [router, urlBoard],
  );

  const board = useMemo(() => getBoardBySlug(boardSlug), [boardSlug]);
  const selectedBoard = selectedBoardSlug ? board : null;

  const value = useMemo(
    () => ({
      selectedBoard,
      selectedBoardSlug,
      boardKnown,
      board,
      boardSlug,
      hasExplicitSelection,
      isBoardRoute: urlBoard !== null,
      setBoardSlug,
      switchBoard,
    }),
    [selectedBoard, selectedBoardSlug, boardKnown, board, boardSlug, hasExplicitSelection, urlBoard, setBoardSlug, switchBoard],
  );

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}

export function useBoard(): BoardContextValue {
  const ctx = useContext(BoardContext);
  if (!ctx) {
    throw new Error("useBoard must be used within BoardProvider");
  }
  return ctx;
}

/**
 * Remember a board and qualification chosen outside the board routes (the learner portal's context
 * switcher and onboarding), so the public site opens on the same place.
 */
export function rememberStudyContext(board: BoardSlug, qualification: string | null): void {
  writeStorage(BOARD_STORAGE_KEY, board);
  if (qualification && getQualification(board, qualification)) {
    const recent = parseRecent(getRecentSnapshot());
    if (recent[board] !== qualification) {
      writeStorage(RECENT_QUALIFICATIONS_KEY, JSON.stringify({ ...recent, [board]: qualification }));
    }
  }
}

/** The qualification a student last browsed on this board, if any. */
export function useRecentQualification(board: BoardSlug): string | null {
  const raw = useSyncExternalStore(subscribeStorage, getRecentSnapshot, getServerSnapshot);
  return useMemo(() => parseRecent(raw)[board] ?? null, [raw, board]);
}

/**
 * Where "Past papers" takes a student on their board: the level first, then the subject, then its
 * papers (owner, 12 Dec 2026). The level they last browsed is tagged "Last viewed" there, not
 * skipped to, and a chosen subject opens its papers, never the subject page.
 */
export function useBoardPastPapersHref(): string {
  const { selectedBoardSlug } = useBoard();
  // No board chosen yet: the board list, where choosing one opens its levels.
  return selectedBoardSlug ? routes.boardPastPapers(selectedBoardSlug) : routes.boards();
}

/** @deprecated The earlier name of `useBoardPastPapersHref`, kept for code still using it. */
export const useBoardHomeHref = useBoardPastPapersHref;

/**
 * Selection state for a board picker. Off board routes, arrow keys select immediately (the
 * homepage and header simply remember the board). On board routes a selection navigates, so
 * arrows only move a pending choice and click or Enter commits it.
 */
export function useBoardPicker(onCommit?: (slug: BoardSlug) => void) {
  const { selectedBoardSlug, switchBoard } = useBoard();
  const [pending, setPending] = useState<BoardSlug | null>(null);

  // Arrow keys only move a pending choice: a board change can navigate (board routes) or clear the
  // level and subject of a board-scoped listing, so it happens on click, Enter or Space.
  const preview = useCallback((slug: BoardSlug) => setPending(slug), []);

  const commit = useCallback(
    (slug: BoardSlug) => {
      setPending(null);
      switchBoard(slug);
      onCommit?.(slug);
    },
    [switchBoard, onCommit],
  );

  const reset = useCallback(() => setPending(null), []);

  return { selected: pending ?? selectedBoardSlug, preview, commit, reset };
}

/**
 * For listings that keep their board in `?board=` (the shop, courses, search, plans): a board in the
 * URL becomes the chosen board, so a shared or bookmarked link opens on its board; without one, the
 * chosen board is written into the URL (no navigation), so the address always names the board shown.
 */
export function useBoardParam(param: string | null | undefined): void {
  const { selectedBoardSlug, boardKnown, setBoardSlug } = useBoard();
  const adopted = useRef(false);
  useEffect(() => {
    if (!boardKnown) return;
    if (!adopted.current) {
      adopted.current = true;
      if (isBoardSlug(param) && param !== selectedBoardSlug) {
        setBoardSlug(param);
        return;
      }
    }
    if (selectedBoardSlug && param !== selectedBoardSlug) {
      const url = new URL(window.location.href);
      url.searchParams.set("board", selectedBoardSlug);
      try {
        window.history.replaceState(null, "", url);
      } catch {
        // Throttled by the browser: the page itself is still on the right board.
      }
    }
  }, [boardKnown, param, selectedBoardSlug, setBoardSlug]);
}
