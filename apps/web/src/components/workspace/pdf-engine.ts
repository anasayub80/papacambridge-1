/**
 * Lazy PDF.js loader. Nothing here runs until a reader pane asks for a document, so the library
 * (about 137 KB gzip) and its worker (about 380 KB gzip) never load on listing or marketing pages.
 * Rendering stays on the main thread canvas; parsing runs in the module worker.
 */
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

type PdfJs = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<PdfJs> | null = null;

export function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist")
    .then((pdfjs) => {
      if (!pdfjs.GlobalWorkerOptions.workerPort) {
        pdfjs.GlobalWorkerOptions.workerPort = new Worker(
          new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
          { type: "module" },
        );
      }
      return pdfjs;
    })
    .catch((error: unknown) => {
      // Let a later retry load the chunk again (for example after a dropped connection).
      pdfjsPromise = null;
      throw error;
    });
  return pdfjsPromise;
}

export interface LoadProgress {
  loaded: number;
  /** Unknown when the server sends no length. Never invent one. */
  total: number | null;
}

export interface OpenedDocument {
  promise: Promise<PDFDocumentProxy>;
  /** Cancels the download and frees the worker-side document. Safe to call more than once. */
  destroy: () => void;
}

/** Opens a same-origin sample PDF. Only local `/samples/` files are allowed in this prototype. */
export function openPdf(url: string, onProgress?: (progress: LoadProgress) => void): OpenedDocument {
  let task: PDFDocumentLoadingTask | null = null;
  let destroyed = false;

  const promise = (async () => {
    if (!url.startsWith("/samples/")) throw new Error("Only local sample documents can be opened.");
    const pdfjs = await loadPdfJs();
    if (destroyed) throw new DOMException("Cancelled", "AbortError");
    task = pdfjs.getDocument({
      url,
      // Plain main-thread canvas rendering; no extra renderer worker.
      disableWorkerRendering: true,
      enableXfa: false,
      verbosity: 0,
    });
    if (onProgress) {
      task.onProgress = ({ loaded, total }: { loaded: number; total?: number }) =>
        onProgress({ loaded, total: total && total > 0 ? total : null });
    }
    return task.promise;
  })();

  return {
    promise,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      void task?.destroy();
    },
  };
}

export type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
