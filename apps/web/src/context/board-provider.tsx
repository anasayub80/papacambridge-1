"use client";

import {
  BOARD_STORAGE_KEY,
  DEFAULT_BOARD_SLUG,
  getBoardBySlug,
  isBoardSlug,
  type BoardSlug,
  type ExamBoardCandidate,
} from "@/data/boards";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

interface BoardContextValue {
  board: ExamBoardCandidate;
  boardSlug: BoardSlug;
  hasExplicitSelection: boolean;
  setBoardSlug: (slug: BoardSlug) => void;
}

const BoardContext = createContext<BoardContextValue | null>(null);
const BOARD_EVENT = "pc:board-change";

function subscribeBoard(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === BOARD_STORAGE_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(BOARD_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(BOARD_EVENT, callback);
  };
}

function getBoardSnapshot(): string {
  try {
    const saved = window.localStorage.getItem(BOARD_STORAGE_KEY);
    if (isBoardSlug(saved)) return saved;
  } catch {
    // Restricted storage environment
  }
  return "";
}

function getServerBoardSnapshot(): string {
  return "";
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const storedSlug = useSyncExternalStore(
    subscribeBoard,
    getBoardSnapshot,
    getServerBoardSnapshot,
  );

  const hasExplicitSelection = isBoardSlug(storedSlug);
  const boardSlug: BoardSlug = hasExplicitSelection ? storedSlug : DEFAULT_BOARD_SLUG;

  const setBoardSlug = useCallback((slug: BoardSlug) => {
    try {
      window.localStorage.setItem(BOARD_STORAGE_KEY, slug);
    } catch {
      // Non-fatal in storage-restricted modes
    }
    window.dispatchEvent(new Event(BOARD_EVENT));
  }, []);

  const board = useMemo(() => getBoardBySlug(boardSlug), [boardSlug]);

  const value = useMemo(
    () => ({ board, boardSlug, hasExplicitSelection, setBoardSlug }),
    [board, boardSlug, hasExplicitSelection, setBoardSlug],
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
