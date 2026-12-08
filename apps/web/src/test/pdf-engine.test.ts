import { describe, expect, it, vi } from "vitest";

// PDF.js cannot run in jsdom. This stands in for its API, to check how the reader hands it a worker.
const pdfjs = vi.hoisted(() => {
  class PDFWorker {
    constructor(readonly options: { port: unknown }) {}
    static create(options: { port: unknown }) {
      return new PDFWorker(options);
    }
  }
  return {
    PDFWorker,
    GlobalWorkerOptions: { workerPort: null as unknown },
    getDocument: vi.fn<(params: { url: string; worker?: unknown }) => object>(() => ({
      promise: new Promise(() => {}),
      destroy: vi.fn(async () => {}),
      onProgress: null,
    })),
  };
});
vi.mock("pdfjs-dist", () => pdfjs);
vi.stubGlobal(
  "Worker",
  class {
    constructor(readonly url: URL) {}
  },
);

describe("PDF engine", () => {
  it("opens every document on one shared worker that no document owns", async () => {
    const { openPdf } = await import("@/components/workspace/pdf-engine");
    const qp = openPdf("/samples/papers/sample-maths-qp.pdf");
    openPdf("/samples/papers/sample-maths-ms.pdf");
    await vi.waitFor(() => expect(pdfjs.getDocument).toHaveBeenCalledTimes(2));

    // Passed as `worker`, the loading task does not own it: PDF.js only destroys a worker it
    // created itself. Through GlobalWorkerOptions.workerPort, closing any one document tore
    // down the worker the other documents were still using (split view, switching papers).
    const [first, second] = pdfjs.getDocument.mock.calls.map(([params]) => params);
    expect(first!.worker).toBeInstanceOf(pdfjs.PDFWorker);
    expect(second!.worker).toBe(first!.worker);
    expect(pdfjs.GlobalWorkerOptions.workerPort).toBeNull();

    qp.destroy();
    openPdf("/samples/papers/sample-maths-qp.pdf");
    await vi.waitFor(() => expect(pdfjs.getDocument).toHaveBeenCalledTimes(3));
    expect(pdfjs.getDocument.mock.calls[2]![0].worker).toBe(first!.worker);
  });

  it("only opens local sample documents", async () => {
    const { openPdf } = await import("@/components/workspace/pdf-engine");
    await expect(openPdf("https://example.com/paper.pdf").promise).rejects.toThrow(/Only local sample documents/);
  });
});
