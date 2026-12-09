import { AppProviders } from "@/components/providers";
import { annotationStore } from "@/components/workspace/annotations/store";
import { AssistantFallback, assistantMode, ASSISTANT_WIDTH } from "@/components/workspace/assistant/assistant-panel";
import { PROMPTS, promptFor, sampleReply } from "@/components/workspace/assistant/assistant-samples";
import { assistantStore, SLOW_REPLY_MS, type AssistantContext } from "@/components/workspace/assistant/assistant-store";
import { PaperWorkspace } from "@/components/workspace/paper-workspace";
import { resetPageTone } from "@/components/workspace/page-tone";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
}));

// PDF.js cannot run in jsdom: every document stays in its loading state.
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => {})),
  openPdf: vi.fn(() => ({ promise: new Promise(() => {}), destroy: vi.fn() })),
}));

const PAPER = "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42";
const CONTEXT: AssistantContext = {
  key: "caie/igcse/mathematics-0580/2025-mj-42",
  subject: "Mathematics 0580",
  paper: "Paper 4 · Variant 2",
  series: "May/June 2025",
  doc: "Question paper",
};
const realMatchMedia = window.matchMedia;

function renderWorkspace() {
  return render(
    <AppProviders>
      <PaperWorkspace
        board="caie"
        qualificationSlug="igcse"
        qualificationName="IGCSE"
        subjectSlug="mathematics-0580"
        itemSlug="2025-mj-42"
        initialDoc={null}
        initialView="single"
        initialSide={null}
      />
    </AppProviders>,
  );
}

const headerButton = () => screen.getAllByRole("button", { name: "Study Assistant" })[0]!;
/** Opens the panel and waits for its conversation, which loads on first use. */
const openPanel = async () => {
  fireEvent.click(headerButton());
  const panel = await screen.findByRole("complementary", { name: "Study assistant" });
  await within(panel).findByRole("textbox", { name: "Message to the study assistant" });
  return panel;
};
const composer = () => screen.getByRole("textbox", { name: "Message to the study assistant" });

/** Phones: (max-width: 720px) matches. */
function emulatePhone() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("max-width: 720px"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

beforeEach(() => {
  annotationStore.reset();
  assistantStore.resetAll();
  resetPageTone();
  window.history.replaceState(null, "", PAPER);
});
afterEach(() => {
  window.matchMedia = realMatchMedia;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("assistant layout", () => {
  it("docks only while the document keeps a readable width, and is a full-screen view on phones", () => {
    expect(assistantMode({ phone: true, bodyWidth: 375, indexWidth: 0, split: false })).toBe("sheet");
    expect(assistantMode({ phone: false, bodyWidth: 1440, indexWidth: 280, split: false })).toBe("dock");
    expect(assistantMode({ phone: false, bodyWidth: 1440, indexWidth: 280, split: true })).toBe("overlay");
    expect(assistantMode({ phone: false, bodyWidth: 1440, indexWidth: 0, split: true })).toBe("dock");
    expect(assistantMode({ phone: false, bodyWidth: 1024, indexWidth: 0, split: false })).toBe("dock");
    expect(assistantMode({ phone: false, bodyWidth: 768, indexWidth: 0, split: false })).toBe("overlay");
  });

  it("keeps the panel width in step with the stylesheet, which uses tokens only", () => {
    const css = readFileSync(
      resolve(import.meta.dirname, "../app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css"),
      "utf8",
    );
    expect(css).toContain(`--asst-w: ${ASSISTANT_WIDTH}px;`);
    const section = css.slice(css.indexOf("Study assistant (prototype"), css.indexOf("---------- Responsive"));
    expect(section.length).toBeGreaterThan(100);
    expect(section).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("assistant store and samples", () => {
  it("keeps one conversation per paper and clears only the one reset", () => {
    assistantStore.send(CONTEXT.key, "How should I approach this paper?", "approach", CONTEXT, sampleReply);
    assistantStore.send("other/paper", "Hello", null, { ...CONTEXT, key: "other/paper" }, sampleReply);
    expect(assistantStore.get(CONTEXT.key).messages.map((m) => m.role)).toEqual(["student", "sample"]);
    assistantStore.reset(CONTEXT.key);
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(0);
    expect(assistantStore.get("other/paper").messages).toHaveLength(2);
  });

  it("ignores empty messages and does not send twice while a reply is pending", () => {
    vi.useFakeTimers();
    assistantStore.send(CONTEXT.key, "   ", null, CONTEXT, sampleReply);
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(0);
    assistantStore.setMode("slow");
    assistantStore.send(CONTEXT.key, "First", null, CONTEXT, sampleReply);
    assistantStore.send(CONTEXT.key, "Second", null, CONTEXT, sampleReply);
    expect(assistantStore.get(CONTEXT.key)).toMatchObject({ pending: { kind: "loading" } });
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(1);
    vi.advanceTimersByTime(SLOW_REPLY_MS);
    expect(assistantStore.get(CONTEXT.key).pending).toBeNull();
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(2);
  });

  it("answers again on retry after a simulated failure", () => {
    assistantStore.setMode("fail");
    assistantStore.send(CONTEXT.key, "What does the mark scheme look for?", "marks", CONTEXT, sampleReply);
    expect(assistantStore.get(CONTEXT.key)).toMatchObject({ pending: { kind: "error" } });
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(1);
    assistantStore.retry(CONTEXT.key, "marks", CONTEXT, sampleReply);
    expect(assistantStore.get(CONTEXT.key).pending).toBeNull();
    expect(assistantStore.get(CONTEXT.key).messages.at(-1)?.text).toMatch(/mark scheme/);
  });

  it("says plainly that free text cannot be answered, and only matches the suggested questions", () => {
    expect(promptFor("  how should I approach THIS paper? ")).toBe("approach");
    expect(promptFor("Check my answer")).toBeNull();
    expect(sampleReply(CONTEXT, null).text).toMatch(/can.t read or answer your question/);
    for (const prompt of PROMPTS) {
      const reply = sampleReply(CONTEXT, prompt.id);
      expect(reply.text.length).toBeGreaterThan(10);
      // General study advice: never a mark, grade or answer to a real question.
      expect(`${reply.text} ${(reply.steps ?? []).join(" ")}`).not.toMatch(/\b(grade [A-U9]|you scored|the answer is|\d+ marks? out of)\b/i);
    }
  });

  it("shows a retry when the conversation's code fails to load", () => {
    const retry = vi.fn();
    render(<AssistantFallback variant="panel" onClose={vi.fn()} titleId="t" error onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("The study assistant didn’t load");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe("study assistant in the reader", () => {
  it("never opens by itself", () => {
    renderWorkspace();
    expect(screen.queryByRole("complementary", { name: "Study assistant" })).toBeNull();
    for (const button of screen.getAllByRole("button", { name: "Study Assistant" })) {
      expect(button).toHaveAttribute("aria-expanded", "false");
    }
    expect(window.location.search).toBe("");
  });

  it("opens beside the paper with its context, keeps the panes mounted and focuses the composer", async () => {
    const { container } = renderWorkspace();
    const pane = screen.getByRole("region", { name: "Question paper" });
    const panel = await openPanel();
    expect(panel).toHaveAttribute("data-mode", "dock");
    expect(headerButton()).toHaveAttribute("aria-expanded", "true");
    expect(headerButton()).toHaveAttribute("aria-controls", panel.id);
    expect(within(panel).getByText("Prototype")).toBeInTheDocument();
    expect(panel).toHaveTextContent("Mathematics 0580 · Paper 4 · Variant 2 · May/June 2025");
    expect(panel).toHaveTextContent("Reading the question paper");
    await waitFor(() => expect(composer()).toHaveFocus());
    // The document was not remounted: same pane element, and the page is not covered.
    expect(screen.getByRole("region", { name: "Question paper" })).toBe(pane);
    expect(container.querySelector(".ws")).toHaveAttribute("data-assistant", "dock");
  });

  it("answers suggested questions with labelled sample replies and sends typed messages with Enter", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderWorkspace();
    const panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "How should I approach this paper?" }));
    const log = within(panel).getByRole("log", { name: "Conversation" });
    expect(log).toHaveTextContent("You: How should I approach this paper?");
    expect(within(log).getByText("Sample reply")).toBeInTheDocument();
    expect(within(log).getByText("Written in advance, not AI")).toBeInTheDocument();

    const box = await waitFor(() => composer());
    fireEvent.change(box, { target: { value: "Line one" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(log).not.toHaveTextContent("Line one");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(log).toHaveTextContent("You: Line one");
    expect(box).toHaveValue("");
    expect(within(log).getAllByText("Sample reply")).toHaveLength(2);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps the send button inert while empty, and starts a new conversation", async () => {
    renderWorkspace();
    const panel = await openPanel();
    const send = within(panel).getByRole("button", { name: "Send message" });
    expect(send).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(send);
    expect(within(panel).getByRole("log", { hidden: true })).not.toBeVisible();
    expect(within(panel).getByRole("button", { name: "New conversation" })).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(within(panel).getByRole("button", { name: "See a sample conversation" }));
    expect(within(panel).getAllByText("Sample reply")).toHaveLength(2);
    fireEvent.click(within(panel).getByRole("button", { name: "New conversation" }));
    expect(within(panel).getByText("Ask about this paper")).toBeInTheDocument();
    expect(within(panel).queryByText("Sample reply")).toBeNull();
  });

  it("shows loading and error states with a retry (dev-only preview states)", async () => {
    renderWorkspace();
    const panel = await openPanel();
    act(() => assistantStore.setMode("slow"));
    fireEvent.click(within(panel).getByRole("button", { name: "Make a revision plan from this paper" }));
    expect(within(panel).getByRole("status")).toHaveTextContent("Preparing a sample reply…");
    expect(within(panel).getByRole("button", { name: "Send message" })).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(within(panel).queryByRole("status")).toBeNull(), { timeout: SLOW_REPLY_MS + 1000 });

    act(() => assistantStore.setMode("fail"));
    fireEvent.change(composer(), { target: { value: "What does the mark scheme look for?" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Send message" }));
    const alert = within(panel).getByRole("alert");
    expect(alert).toHaveTextContent("Your message is kept");
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(within(panel).queryByRole("alert")).toBeNull();
    expect(within(panel).getAllByText("Sample reply")).toHaveLength(2);
    expect(within(panel).getByRole("button", { name: /Preview states \(dev only\)/ })).toBeInTheDocument();
  });

  it("closes with Escape or the close button, returns focus to its button and keeps the conversation", async () => {
    renderWorkspace();
    let panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "What does the mark scheme look for?" }));
    fireEvent.keyDown(composer(), { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Study assistant" })).toBeNull();
    expect(headerButton()).toHaveFocus();
    expect(headerButton()).toHaveAttribute("aria-expanded", "false");

    panel = await openPanel();
    expect(within(panel).getByRole("log")).toHaveTextContent("What does the mark scheme look for?");
    fireEvent.click(within(panel).getByRole("button", { name: "Close study assistant" }));
    expect(screen.queryByRole("complementary", { name: "Study assistant" })).toBeNull();
    expect(headerButton()).toHaveFocus();
  });

  it("leaves Ctrl/Cmd+F to the paper's find while the panel is beside it", async () => {
    renderWorkspace();
    await openPanel();
    // The reader takes the shortcut (its find opens once the document has loaded; see
    // reader-keyboard.test.tsx) and the panel stays open.
    const notPrevented = fireEvent.keyDown(composer(), { key: "f", ctrlKey: true });
    expect(notPrevented).toBe(false);
    expect(screen.getByRole("complementary", { name: "Study assistant" })).toBeInTheDocument();
  });

  it("explains the proposed Pro rule and links back to this paper", async () => {
    renderWorkspace();
    const panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "About the study assistant" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("link", { name: /See Pro sessions/ })).toHaveAttribute(
      "href",
      `/pro?from=${encodeURIComponent(PAPER)}#plans`,
    );
    expect(within(dialog).queryByRole("link", { name: /Try/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Back to the paper" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("complementary", { name: "Study assistant" })).toBeInTheDocument();
  });

  it("opens as a full-screen view on phones, with Back to paper focused", async () => {
    emulatePhone();
    renderWorkspace();
    const dockButton = screen.getAllByRole("button", { name: "Study Assistant" }).find((b) => b.className.includes("ws-hbtn--dock"))!;
    dockButton.focus();
    fireEvent.click(dockButton);
    const dialog = await screen.findByRole("dialog", { name: "Study assistant" });
    const back = await within(dialog).findByRole("button", { name: "Back to paper" });
    await waitFor(() => expect(back).toHaveFocus());
    expect(within(dialog).queryByRole("button", { name: "Close study assistant" })).toBeNull();
    // The page's own find is left alone while the paper is covered.
    expect(fireEvent.keyDown(window, { key: "f", ctrlKey: true })).toBe(true);
    // The paper stays mounted underneath.
    expect(screen.getByRole("region", { name: "Question paper", hidden: true })).toBeInTheDocument();
    fireEvent.click(back);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
