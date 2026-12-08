import { usePdfDocument } from "@/components/workspace/use-pdf-document";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// One controllable document: the test decides when it opens and when PDF.js reports progress.
const engine = vi.hoisted(() => {
  const control: { progress?: (p: { loaded: number; total: number | null }) => void; open?: (doc: unknown) => void } =
    {};
  return {
    control,
    openPdf: vi.fn((_src: string, onProgress?: (p: { loaded: number; total: number | null }) => void) => {
      control.progress = onProgress;
      return { promise: new Promise((resolve) => (control.open = resolve)), destroy: vi.fn() };
    }),
  };
});
vi.mock("@/components/workspace/pdf-engine", () => ({ openPdf: engine.openPdf }));

const doc = {
  numPages: 2,
  getPage: async () => ({ getViewport: () => ({ width: 595, height: 842 }) }),
};

describe("usePdfDocument", () => {
  it("stays ready when PDF.js reports download progress after the document has opened", async () => {
    const { result } = renderHook(() => usePdfDocument("/samples/papers/sample-maths-qp.pdf"));
    act(() => engine.control.progress!({ loaded: 50, total: 100 }));
    expect(result.current).toMatchObject({ status: "loading", progress: { loaded: 50, total: 100 } });

    await act(async () => engine.control.open!(doc));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({ pages: [{ width: 595, height: 842 }, { width: 595, height: 842 }] });

    // A last progress event after opening used to put the pane back into "Loading … 100%" for good.
    act(() => engine.control.progress!({ loaded: 100, total: 100 }));
    expect(result.current.status).toBe("ready");
  });
});
