"use client";

import { useCallback, useEffect, useState } from "react";
import { openPdf, type LoadProgress, type PDFDocumentProxy } from "./pdf-engine";

export interface PageSize {
  /** PDF points at scale 1 (rotation applied). */
  width: number;
  height: number;
}

export type PdfDocumentState =
  | { status: "loading"; progress: LoadProgress | null }
  | { status: "error"; message: string }
  | { status: "ready"; doc: PDFDocumentProxy; pages: readonly PageSize[] };

/**
 * Loads one document for one pane. The pane owns it: switching away keeps it while the pane is
 * mounted, and unmounting destroys it (download, worker copy and page caches).
 */
export function usePdfDocument(src: string | null): PdfDocumentState & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  // State belongs to one source and attempt; anything else reads as a fresh load.
  const key = `${src ?? ""}#${attempt}`;
  const [entry, setEntry] = useState<{ key: string; value: PdfDocumentState } | null>(null);
  const state: PdfDocumentState = entry?.key === key ? entry.value : { status: "loading", progress: null };

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    // PDF.js can report download progress after the document has opened. Once it has, progress
    // never puts the pane back into "Loading" (that left a loaded document stuck at "100%").
    let settled = false;
    const setState = (value: PdfDocumentState) => setEntry({ key, value });
    const opened = openPdf(src, (progress) => {
      if (!cancelled && !settled) setState({ status: "loading", progress });
    });
    opened.promise
      .then(async (doc) => {
        settled = true;
        const pages = await Promise.all(
          Array.from({ length: doc.numPages }, async (_, index) => {
            const page = await doc.getPage(index + 1);
            const { width, height } = page.getViewport({ scale: 1 });
            return { width, height };
          }),
        );
        if (!cancelled) setState({ status: "ready", doc, pages });
      })
      .catch((error: unknown) => {
        settled = true;
        if (cancelled) return;
        const message = error instanceof Error && error.message ? error.message : "The document could not be loaded.";
        setState({ status: "error", message });
      });
    return () => {
      cancelled = true;
      opened.destroy();
    };
  }, [src, key]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
