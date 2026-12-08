"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** How far below the window a block starts its fade-up, so it is moving before it shows. */
const LEAD = 64;

/**
 * Fades `.reveal` blocks up as they scroll in from below.
 *
 * Content is never hidden while it waits: a block only animates once it is about to enter the
 * window, so it stays visible with JavaScript off or late, with reduced motion, in print and in
 * full-page captures (which render the whole page without scrolling it). Blocks that are already on
 * screen, above it, or reached by a jump (anchor link, End key, restored scroll) are marked shown
 * without animating, so nothing blinks out and back.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal:not(.is-in):not(.is-shown)"));
    if (els.length === 0) return;
    const reduce =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver !== "function") {
      els.forEach((el) => el.classList.add("is-shown"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          // Still (almost) entirely below the window: animate it in. Otherwise it is already in
          // view, so leave it as it is.
          const entering = entry.boundingClientRect.top > window.innerHeight - 8;
          entry.target.classList.add(entering ? "is-in" : "is-shown");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: `0px 0px ${LEAD}px 0px`, threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return null;
}
