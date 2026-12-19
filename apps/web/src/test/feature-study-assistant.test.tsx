/**
 * The Study Assistant landing page (owner brief, 19 Dec 2026, Phase 4's ten sections), at
 * `/features/study-assistant`: premium, as the Student Plans list it; described as the full feature
 * (owner, 19 Dec 2026) but only by what the assistant's panel offers; and demonstrated with the
 * panel's own parts on a scripted, labelled sample conversation that never reaches the assistant's
 * store, the sample adapter, storage or the network.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { assistantUi } from "@/components/workspace/assistant/assistant-session";
import { assistantStore } from "@/components/workspace/assistant/assistant-store";
import { STUDY_ASSISTANT_PAGE } from "@/data/features/study-assistant-page";
import { demoReplyKey, studyAssistantDemoSetup } from "@/data/features/study-assistant-demo";
import { isValidReply } from "@/lib/assistant/reply";
import { suggestedActions } from "@/lib/assistant/suggest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/study-assistant",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("study-assistant"));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** The demo, once its panel has loaded. */
async function demo() {
  const region = within(screen.getByRole("region", { name: "Try the assistant" }));
  await waitFor(() => expect(region.getByRole("heading", { level: 3, name: "Study assistant" })).toBeInTheDocument(), { timeout: 20_000 });
  return region;
}

const storageSnapshot = () => ({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("the Study Assistant page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("study-assistant"));
    expect(meta.title).toBe(STUDY_ASSISTANT_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/study-assistant");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, description: meta.description, url: "/features/study-assistant" });
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Stuck? Just ask. Help as you study." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try the assistant",
      "Why ask here",
      "How it works",
      "Everything in the assistant",
      "In every Student Plan",
      "Related features",
      "Questions about Study Assistant",
      "Ask your first question.",
    ]);
  });

  it("says it is premium and in every plan, from the plans, with no price anywhere", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Study Assistant·Premium");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    const access = screen.getByRole("region", { name: "In every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b|free trial/i);
  });

  it("opens the assistant's tool on the chosen board's past papers, and the plans with the board", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Study Assistant/ })[0]).toHaveAttribute("href", "/boards/caie/past-papers"));
    for (const link of screen.getAllByRole("link", { name: /^Explore Student Plans/ })) expect(link).toHaveAttribute("href", "/pricing?board=caie#plans");
    expect(screen.getByRole("link", { name: "Try the assistant" })).toHaveAttribute("href", "#demo");
  });

  it("claims no coverage, figures, limits or AI model, and keeps the copy's shape", () => {
    const copy = JSON.stringify(STUDY_ASSISTANT_PAGE);
    expect(copy).not.toMatch(/every past paper|all past papers|official|every subject|every board|guarantee|instant|24\/7|unlimited|GPT|Claude|Gemini|\d+%/i);
    expect(STUDY_ASSISTANT_PAGE.screens).toBeUndefined();
    // Each phrase fits one line at 375px with the 38px floor (measured: ~18 characters).
    for (const line of STUDY_ASSISTANT_PAGE.hero.title) expect(line.length).toBeLessThanOrEqual(18);
    expect(STUDY_ASSISTANT_PAGE.benefits.items).toHaveLength(3);
    expect(STUDY_ASSISTANT_PAGE.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(STUDY_ASSISTANT_PAGE.steps.items.length).toBeLessThanOrEqual(4);
    expect(STUDY_ASSISTANT_PAGE.capabilities.groups.length).toBeLessThanOrEqual(4);
    for (const group of STUDY_ASSISTANT_PAGE.capabilities.groups) expect(group.items.length).toBeGreaterThanOrEqual(3);
    for (const group of STUDY_ASSISTANT_PAGE.capabilities.groups) expect(group.items.length).toBeLessThanOrEqual(5);
    expect(STUDY_ASSISTANT_PAGE.faqs.length).toBeGreaterThanOrEqual(5);
    expect(STUDY_ASSISTANT_PAGE.faqs.length).toBeLessThanOrEqual(6);
    // The demonstration is named a sample conversation, not a live AI.
    expect(STUDY_ASSISTANT_PAGE.demo?.note).toMatch(/sample conversation/i);
    expect(STUDY_ASSISTANT_PAGE.demo?.note).toMatch(/not generated by AI/);
  });

  it("scripts only replies the assistant itself would show, for suggestions practice mode allows", () => {
    const setup = studyAssistantDemoSetup()!;
    expect(setup.context).toMatchObject({ kind: "topic-question", mode: "practice" });
    const allowed = suggestedActions(setup.context, { guided: true });
    for (const id of setup.offered) expect(allowed).toContain(id);
    expect(setup.offered).toEqual(["explain-question", "hint", "guided"]);
    for (const reply of Object.values(setup.replies)) expect(isValidReply(reply), reply.sampleId).toBe(true);
    // Every step of the script leads somewhere: hints 1 to 4, and each guided choice.
    for (const level of [1, 2, 3, 4] as const) expect(setup.replies[demoReplyKey({ action: "hint", params: { level } })!]).toBeDefined();
    for (const reply of Object.values(setup.replies)) {
      if (reply.more) expect(setup.replies[demoReplyKey(reply.more.request)!], reply.sampleId).toBeDefined();
      reply.check?.choices.forEach((_, choice) =>
        expect(setup.replies[demoReplyKey({ action: "check-answer", params: { check: reply.check!.id, choice } })!], `${reply.sampleId} → ${choice}`).toBeDefined(),
      );
    }
    // Practice mode never gives the answer: no reply before the worked solution states it.
    for (const reply of Object.values(setup.replies)) expect(JSON.stringify(reply.blocks), reply.sampleId).not.toMatch(/1\.5/);
    // The setup is plain data the server can hand to the client.
    expect(JSON.parse(JSON.stringify(setup))).toEqual(setup);
  });

  it("demonstrates the assistant: suggestions, hints one at a time, then the worked solution", { timeout: 30_000 }, async () => {
    await renderPage();
    const region = await demo();
    expect(region.getByText("Synthetic sample")).toBeInTheDocument();
    expect(region.getByText("Topical question")).toBeInTheDocument();
    expect(region.getByText("Ask about this question")).toBeInTheDocument();
    const suggested = within(region.getByRole("list", { name: "Suggested" }));
    expect(suggested.getAllByRole("button").map((button) => button.textContent)).toEqual(["Explain this question", "Give me a hint", "Work through it with me"]);

    fireEvent.click(suggested.getByRole("button", { name: "Give me a hint" }));
    const log = within(region.getByRole("log", { name: "Conversation" }));
    expect(log.getByText("Give me a hint")).toBeInTheDocument();
    expect(log.getByText(/Hint 1 of 4/)).toBeInTheDocument();
    // Each reply is labelled as written in advance, and says what it rests on.
    expect(log.getByText("Written in advance, not AI")).toBeInTheDocument();
    expect(log.getByText(/They never give the final answer/)).toBeInTheDocument();

    fireEvent.click(log.getByRole("button", { name: "Next hint" }));
    expect(log.getByText(/Hint 2 of 4/)).toBeInTheDocument();
    fireEvent.click(log.getByRole("button", { name: "Next hint" }));
    expect(log.getByText(/Hint 3 of 4/)).toBeInTheDocument();
    // Only the latest reply's buttons act.
    expect(log.queryAllByRole("button", { name: "Next hint" })).toHaveLength(0);
    fireEvent.click(log.getByRole("button", { name: "Show the full explanation" }));
    expect(log.getByText(/Hint 4 of 4/)).toBeInTheDocument();

    expect(region.queryByRole("region", { name: "Mark scheme" })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(log.getByRole("button", { name: "Show the worked solution" }));
    });
    const scheme = within(region.getByRole("region", { name: "Mark scheme" }));
    expect(scheme.getByText("Worked solution")).toBeInTheDocument();
    expect(scheme.getByText("1.5 m/s²")).toBeInTheDocument();

    // Reactions stay in the demo.
    const helpful = log.getAllByRole("button", { name: "Helpful" })[0]!;
    fireEvent.click(helpful);
    expect(helpful).toHaveAttribute("aria-pressed", "true");

    // Start again: the empty panel and no solution.
    fireEvent.click(region.getByRole("button", { name: "Start again" }));
    expect(region.getByRole("list", { name: "Suggested" })).toBeInTheDocument();
    expect(region.queryByRole("region", { name: "Mark scheme" })).not.toBeInTheDocument();
    // The empty conversation is hidden, as in the panel.
    expect(region.queryByRole("log")).not.toBeInTheDocument();
  });

  it("works through the steps with a check at each, and says try again after a wrong pick", { timeout: 30_000 }, async () => {
    await renderPage();
    const region = await demo();
    fireEvent.click(region.getByRole("button", { name: "Work through it with me" }));
    const log = within(region.getByRole("log", { name: "Conversation" }));
    expect(log.getByRole("group", { name: "Which equation do you need?" })).toBeInTheDocument();
    fireEvent.click(log.getByRole("button", { name: "acceleration = velocity × time" }));
    expect(log.getByText(/Try again:/)).toBeInTheDocument();
    // The earlier check is shown as it was, and can't be answered again.
    expect(log.getAllByRole("group", { name: "Which equation do you need?" })[0]).toBeDisabled();
    const current = () => log.getAllByRole("group").at(-1)!;
    fireEvent.click(within(current()).getByRole("button", { name: "acceleration = change in velocity ÷ time" }));
    fireEvent.click(within(current()).getByRole("button", { name: "6.0 m/s" }));
    fireEvent.click(within(current()).getByRole("button", { name: "More than 1 m/s²" }));
    expect(log.getByText(/Now write your working/)).toBeInTheDocument();
    expect(log.getByRole("button", { name: "Show the worked solution" })).toBeInTheDocument();
  });

  it("answers typed text with a suggestion only when it matches one, and sends nothing", { timeout: 30_000 }, async () => {
    await renderPage();
    const region = await demo();
    const box = region.getByRole("textbox", { name: "Message to the study assistant" });
    expect(region.getByRole("button", { name: "Send message" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(box, { target: { value: "What is velocity?" } });
    fireEvent.click(region.getByRole("button", { name: "Send message" }));
    const log = within(region.getByRole("log", { name: "Conversation" }));
    expect(log.getByText("What is velocity?")).toBeInTheDocument();
    expect(log.getByText(/sample conversation, so the assistant answers its suggested questions only/)).toBeInTheDocument();
    expect(box).toHaveValue("");
    // Enter sends; a suggestion's words run it.
    fireEvent.change(box, { target: { value: "explain this question" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(log.getByText(/What this question asks for/)).toBeInTheDocument();
    // New conversation empties it.
    fireEvent.click(region.getByRole("button", { name: "New conversation" }));
    expect(region.getByText("Ask about this question")).toBeInTheDocument();
  });

  it("never writes to the assistant's store, its open state or storage", { timeout: 30_000 }, async () => {
    await renderPage();
    const region = await demo();
    const before = storageSnapshot();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const storeChanged = vi.fn();
    const uiChanged = vi.fn();
    const unsubscribeStore = assistantStore.subscribe(storeChanged);
    const unsubscribeUi = assistantUi.subscribe(uiChanged);
    try {
      fireEvent.click(region.getByRole("button", { name: "Explain this question" }));
      fireEvent.click(region.getByRole("button", { name: "Give me a hint" }));
      fireEvent.click(region.getAllByRole("button", { name: "Helpful" })[0]!);
      fireEvent.change(region.getByRole("textbox", { name: "Message to the study assistant" }), { target: { value: "Hello" } });
      fireEvent.click(region.getByRole("button", { name: "Send message" }));
      fireEvent.click(region.getByRole("button", { name: "Start again" }));
      expect(setItem).not.toHaveBeenCalled();
      expect(storageSnapshot()).toEqual(before);
      expect(storeChanged).not.toHaveBeenCalled();
      expect(uiChanged).not.toHaveBeenCalled();
      expect(assistantStore.get(studyAssistantDemoSetup()!.context.key).messages).toEqual([]);
    } finally {
      unsubscribeStore();
      unsubscribeUi();
      setItem.mockRestore();
    }
    // Nor does its code reach the store, the sample adapter, its marking samples or the network.
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/study-assistant-demo.tsx"), "utf8");
    const data = readFileSync(resolve(import.meta.dirname, "../data/features/study-assistant-demo.ts"), "utf8");
    for (const code of [source, data]) {
      expect(code).not.toMatch(/(from |import\()["'][^"']*(assistant-store|lib\/assistant\/samples|lib\/assistant\/marking|assistant-body)["']/);
      expect(code).not.toMatch(/fetch\(|PC_FIXTURES/);
      expect(code).not.toMatch(/^import (?!type)[^;]*assistant-session/m);
    }
  });
});
