"use client";

import { useEffect } from "react";

/**
 * Artwork is lazy so the other theme's copies (not rendered) are never fetched. Once the page has
 * loaded and the browser is idle, this starts the rendered copies further down the page too
 * (about 15 KB in all), so course cards sliding in sideways, fast scrolling and full-page
 * captures never show an empty frame.
 */
export function ArtLoader() {
  useEffect(() => {
    let idle = 0;
    let timer = 0;
    const load = () => {
      document.querySelectorAll<HTMLImageElement>("picture.art img[loading='lazy']").forEach((img) => {
        if (img.offsetParent !== null) img.loading = "eager";
      });
    };
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(load, { timeout: 2000 });
      else timer = window.setTimeout(load, 1200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
