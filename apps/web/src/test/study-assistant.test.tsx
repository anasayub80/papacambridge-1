import { AppProviders } from "@/components/providers";
import { annotationStore } from "@/components/workspace/annotations/store";
import { AssistantFallback, assistantMode, ASSISTANT_WIDTH } from "@/components/workspace/assistant/assistant-panel";
import { assistantUi } from "@/components/workspace/assistant/assistant-session";
import { assistantStore, SLOW_REPLY_MS, type Responder } from "@/components/workspace/assistant/assistant-store";
import { studyContext } from "@/lib/assistant/context";
import { respond } from "@/lib/assistant/samples/respond";
import { suggestedActions } from "@/lib/assistant/suggest";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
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
const CONTEXT = studyContext({
  kind: "paper",
  mode: "reading",
  title: "Mathematics 0580 · Paper 4 · Variant 2",
  ref: { subjectKey: "caie/igcse/mathematics-0580", resource: { type: "paper", id: "2025-mj-42", version: null } },
});
const OFFERED = suggestedActions(CONTEXT);
const MATERIAL = { kind: "paper" as const, subject: "Mathematics 0580", paper: "Paper 4 · Variant 2", mapped: [], solveHref: null };
const reply = (request: Parameters<Responder>[0]) => respond(CONTEXT, MATERIAL, request, OFFERED);
const answer: Responder = reply;
const ask = (key: string, label: string) => assistantStore.send(key, { action: OFFERED.find((id) => label.includes(id.slice(6))) ?? "paper-approach", text: label }, answer);

/** A signed-in synthetic student with a sample pass ("active", "expiring", "expired") or Free. */
function signIn(access: "free" | "active" | "expiring" | "expired") {
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access }));
}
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
  assistantUi.reset();
  window.sessionStorage.clear();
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

  it("keeps the panel width in step with the stylesheets, which use tokens only", () => {
    const reader = readFileSync(resolve(import.meta.dirname, "../app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css"), "utf8");
    const shared = readFileSync(resolve(import.meta.dirname, "../app/assistant.css"), "utf8");
    expect(reader).toContain(`--asst-w: ${ASSISTANT_WIDTH}px;`);
    expect(shared).toContain(`--asst-w: ${ASSISTANT_WIDTH}px;`);
    expect(shared.length).toBeGreaterThan(1000);
    expect(shared).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(shared).not.toMatch(/rgba?\(|hsla?\(/i);
  });
});

describe("assistant store", () => {
  it("keeps one conversation per context and clears only the one reset", () => {
    assistantStore.bindOwner("guest");
    ask(CONTEXT.key, "How should I approach this paper?");
    ask("other", "How should I approach this paper?");
    expect(assistantStore.get(CONTEXT.key).messages.map((m) => m.role)).toEqual(["student", "sample"]);
    assistantStore.reset(CONTEXT.key);
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(0);
    expect(assistantStore.get("other").messages).toHaveLength(2);
  });

  it("drops every conversation, draft and feedback when the account changes or signs out", () => {
    assistantStore.bindOwner("acct:one");
    ask(CONTEXT.key, "How should I approach this paper?");
    assistantStore.setDraft(CONTEXT.key, "half-typed");
    assistantStore.bindOwner("acct:one");
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(2);
    assistantStore.bindOwner("guest");
    expect(assistantStore.get(CONTEXT.key)).toMatchObject({ messages: [], draft: "" });
  });

  it("ignores empty messages and does not send twice while a reply is pending", () => {
    vi.useFakeTimers();
    assistantStore.send(CONTEXT.key, { action: null, text: "   " }, answer);
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(0);
    assistantStore.setPreview("slow");
    assistantStore.send(CONTEXT.key, { action: null, text: "First" }, answer);
    assistantStore.send(CONTEXT.key, { action: null, text: "Second" }, answer);
    expect(assistantStore.get(CONTEXT.key)).toMatchObject({ pending: { kind: "loading" } });
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(1);
    vi.advanceTimersByTime(SLOW_REPLY_MS);
    expect(assistantStore.get(CONTEXT.key).pending).toBeNull();
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(2);
  });

  it("stops a reply that is still coming: it never lands, and it can be asked again", () => {
    vi.useFakeTimers();
    assistantStore.setPreview("slow");
    assistantStore.send(CONTEXT.key, { action: "paper-plan", text: "Make a revision plan from this paper" }, answer);
    assistantStore.stop(CONTEXT.key);
    vi.advanceTimersByTime(SLOW_REPLY_MS * 2);
    const stopped = assistantStore.get(CONTEXT.key);
    expect(stopped.pending).toBeNull();
    expect(stopped.messages.map((m) => m.role)).toEqual(["student", "notice"]);
    expect(stopped.messages[1]).toMatchObject({ tone: "cancelled" });
    assistantStore.setPreview("normal");
    assistantStore.retry(CONTEXT.key, answer);
    expect(assistantStore.get(CONTEXT.key).messages.map((m) => m.role)).toEqual(["student", "sample"]);
  });

  it("answers again on retry after a simulated failure", () => {
    assistantStore.setPreview("fail");
    assistantStore.send(CONTEXT.key, { action: "paper-marks", text: "What does the mark scheme look for?" }, answer);
    expect(assistantStore.get(CONTEXT.key)).toMatchObject({ pending: { kind: "error" } });
    expect(assistantStore.get(CONTEXT.key).messages).toHaveLength(1);
    assistantStore.retry(CONTEXT.key, answer);
    expect(assistantStore.get(CONTEXT.key).pending).toBeNull();
    expect(assistantStore.get(CONTEXT.key).messages.at(-1)).toMatchObject({ role: "sample", reply: { sampleId: "paper/marks" } });
  });

  it("says plainly that typed questions can't be answered, unless they match a suggestion", () => {
    expect(reply({ action: null, text: "Check my answer to 3(b)" })).toMatchObject({ kind: "unsupported", suggestions: OFFERED });
    expect(reply({ action: null, text: "  how should I approach THIS paper " })).toMatchObject({ kind: "reply", reply: { sampleId: "paper/approach" } });
    for (const id of ["paper-approach", "paper-marks", "paper-plan"] as const) {
      const result = reply({ action: id, text: id });
      expect(result.kind).toBe("reply");
      // General study advice: never a mark, grade or answer to a real question.
      expect(JSON.stringify(result)).not.toMatch(/\b(grade [A-U9]|you scored|the answer is|\d+ marks? out of)\b/i);
    }
    // Not mapped: says so, never guesses the paper's topics.
    expect(reply({ action: "paper-topics", text: "What topics?" })).toMatchObject({ kind: "no-context" });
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

  it("shows guests what it is and one way on, without a working composer", async () => {
    renderWorkspace();
    fireEvent.click(headerButton());
    const panel = await screen.findByRole("complementary", { name: "Study assistant" });
    expect(await within(panel).findByText("The study assistant is part of a Student Plan")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", expect.stringContaining("/sign-in"));
    expect(within(panel).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(within(panel).getByRole("textbox", { name: "Message to the study assistant" })).toBeDisabled();
    expect(within(panel).queryByRole("button", { name: "How should I approach this paper?" })).toBeNull();
  });

  it("tells a student whose pass ended, and a Free student, without offering replies", async () => {
    signIn("expired");
    const { unmount } = renderWorkspace();
    fireEvent.click(headerButton());
    let panel = await screen.findByRole("complementary", { name: "Study assistant" });
    expect(await within(panel).findByText("Your sample Student Plan has ended")).toBeInTheDocument();
    unmount();
    signIn("free");
    renderWorkspace();
    fireEvent.click(headerButton());
    panel = await screen.findByRole("complementary", { name: "Study assistant" });
    expect(await within(panel).findByText("The study assistant is part of a Student Plan")).toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  it("opens beside the paper with its context, keeps the panes mounted and focuses the composer", async () => {
    signIn("active");
    const { container } = renderWorkspace();
    const pane = screen.getByRole("region", { name: "Question paper" });
    const panel = await openPanel();
    expect(panel).toHaveAttribute("data-mode", "dock");
    expect(headerButton()).toHaveAttribute("aria-expanded", "true");
    expect(headerButton()).toHaveAttribute("aria-controls", panel.id);
    expect(within(panel).getByText("Prototype")).toBeInTheDocument();
    expect(panel).toHaveTextContent("Past paper");
    expect(panel).toHaveTextContent("Mathematics 0580");
    expect(panel).toHaveTextContent("reading the question paper");
    expect(panel).toHaveTextContent("The assistant doesn't read the PDF");
    await waitFor(() => expect(composer()).toHaveFocus());
    expect(screen.getByRole("region", { name: "Question paper" })).toBe(pane);
    expect(container.querySelector(".ws")).toHaveAttribute("data-assistant", "dock");
  });

  it("answers suggested actions with labelled sample replies and explains what it can't answer", async () => {
    signIn("active");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderWorkspace();
    const panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "How should I approach this paper?" }));
    const log = within(panel).getByRole("log", { name: "Conversation" });
    expect(log).toHaveTextContent("You: How should I approach this paper?");
    expect(await within(log).findByText("Sample reply")).toBeInTheDocument();
    expect(within(log).getByText("Written in advance, not AI")).toBeInTheDocument();
    expect(log).toHaveTextContent("General study advice written in advance");

    const box = await waitFor(() => composer());
    fireEvent.change(box, { target: { value: "Line one" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(log).not.toHaveTextContent("Line one");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(log).toHaveTextContent("You: Line one");
    expect(box).toHaveValue("");
    expect(await within(log).findByText(/can't read typed questions yet/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps the send button inert while empty, and starts a new conversation", async () => {
    signIn("active");
    renderWorkspace();
    const panel = await openPanel();
    const send = within(panel).getByRole("button", { name: "Send message" });
    expect(send).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(send);
    expect(within(panel).getByRole("log", { hidden: true })).not.toBeVisible();
    expect(within(panel).getByRole("button", { name: "New conversation" })).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(within(panel).getByRole("button", { name: "Make a revision plan from this paper" }));
    expect(await within(panel).findByText("Sample reply")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "New conversation" }));
    expect(within(panel).getByText("Ask about this paper")).toBeInTheDocument();
    expect(within(panel).queryByText("Sample reply")).toBeNull();
  });

  it("shows loading with Stop, and an error with Retry (dev-only preview states)", async () => {
    signIn("active");
    renderWorkspace();
    const panel = await openPanel();
    act(() => assistantStore.setPreview("slow"));
    fireEvent.click(within(panel).getByRole("button", { name: "Make a revision plan from this paper" }));
    expect(within(panel).getByText("Preparing a sample reply…")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Send message" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(panel).getByRole("button", { name: "Stop" }));
    expect(within(panel).getByText(/Stopped\. Nothing was sent anywhere/)).toBeInTheDocument();

    act(() => assistantStore.setPreview("fail"));
    fireEvent.change(composer(), { target: { value: "What does the mark scheme look for?" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Send message" }));
    const alert = within(panel).getByRole("alert");
    expect(alert).toHaveTextContent("Your question is kept");
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(within(panel).queryByRole("alert")).toBeNull();
    expect(await within(panel).findByText("Sample reply")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: /Preview states \(dev only\)/ })).toBeInTheDocument();
  });

  it("closes with Escape or the close button, returns focus to its button and keeps the conversation", async () => {
    signIn("active");
    renderWorkspace();
    let panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "What does the mark scheme look for?" }));
    await within(panel).findByText("Sample reply");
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
    signIn("active");
    renderWorkspace();
    await openPanel();
    const notPrevented = fireEvent.keyDown(composer(), { key: "f", ctrlKey: true });
    expect(notPrevented).toBe(false);
    expect(screen.getByRole("complementary", { name: "Study assistant" })).toBeInTheDocument();
  });

  it("explains the plan rule from the More menu and links to the plans", async () => {
    signIn("active");
    renderWorkspace();
    const panel = await openPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "More assistant options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "About the study assistant" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Student Plan feature")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /See Student Plans/ })).toHaveAttribute("href", "/pricing#plans");
    fireEvent.click(within(dialog).getByRole("button", { name: "Back to studying" }));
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
    expect(fireEvent.keyDown(window, { key: "f", ctrlKey: true })).toBe(true);
    expect(screen.getByRole("region", { name: "Question paper", hidden: true })).toBeInTheDocument();
    fireEvent.click(back);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
