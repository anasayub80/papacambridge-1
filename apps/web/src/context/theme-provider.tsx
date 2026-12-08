"use client";

import {
  THEME_STORAGE_KEY,
  isThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@papacambridge/theme";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  /** `origin` (viewport px, usually the clicked control) is where the new theme grows from. */
  setPreference: (next: ThemePreference, origin?: { x: number; y: number }) => void;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void> };
};

let switching = false;

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_EVENT = "pc:theme-change";

function subscribePreference(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getPreferenceSnapshot(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemePreference(stored)) return stored;
  } catch {
    // Restricted storage environment
  }
  return "system";
}

function getServerPreferenceSnapshot(): ThemePreference {
  return "system";
}

function subscribeSystemDark(callback: () => void): () => void {
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  if (!media) return () => {};
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSystemDarkSnapshot(): boolean {
  return Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
}

function getServerSystemDarkSnapshot(): boolean {
  return false;
}

function applyThemeToDocument(preference: ThemePreference, resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribePreference,
    getPreferenceSnapshot,
    getServerPreferenceSnapshot,
  );

  const systemDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getServerSystemDarkSnapshot,
  );

  const resolved = useMemo<ResolvedTheme>(
    () => resolveTheme(preference, systemDark),
    [preference, systemDark],
  );

  useEffect(() => {
    applyThemeToDocument(preference, resolved);
  }, [preference, resolved]);

  const setPreference = useCallback(
    (next: ThemePreference, origin?: { x: number; y: number }) => {
      const before = document.documentElement.dataset.theme;
      const nextResolved = resolveTheme(next, getSystemDarkSnapshot());
      const commit = () => {
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Non-fatal in private browsing
        }
        applyThemeToDocument(next, nextResolved);
        window.dispatchEvent(new Event(THEME_EVENT));
      };

      // When the look changes, the new theme grows out of `origin` as a circle where the
      // browser supports View Transitions; otherwise (or with reduced motion) it switches at once.
      const doc = document as ViewTransitionDoc;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (
        before === nextResolved ||
        !doc.startViewTransition ||
        reduce ||
        document.visibilityState !== "visible" ||
        switching
      ) {
        commit();
        return;
      }
      switching = true;
      const x = origin?.x ?? window.innerWidth - 40;
      const y = origin?.y ?? 32;
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      doc
        .startViewTransition(commit)
        .ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
            { duration: 550, easing: "cubic-bezier(.2, 0, 0, 1)", pseudoElement: "::view-transition-new(root)" },
          );
        })
        .catch(commit)
        .finally(() => window.setTimeout(() => (switching = false), 560));
    },
    [],
  );

  const value = useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
