"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface SearchContextValue {
  isOpen: boolean;
  initialQuery: string;
  openSearch: (initialQuery?: string) => void;
  setSearchOpen: (open: boolean) => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

/**
 * Single owner of global search state and the ⌘K / Ctrl+K shortcut.
 * The header renders the only GlobalSearchModal; other surfaces call openSearch().
 */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState("");

  const openSearch = useCallback((query = "") => {
    setInitialQuery(query);
    setIsOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) {
          setIsOpen(false);
        } else {
          openSearch();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, openSearch]);

  const value = useMemo(
    () => ({ isOpen, initialQuery, openSearch, setSearchOpen: setIsOpen }),
    [isOpen, initialQuery, openSearch],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) {
    throw new Error("useSearch must be used within SearchProvider");
  }
  return ctx;
}
