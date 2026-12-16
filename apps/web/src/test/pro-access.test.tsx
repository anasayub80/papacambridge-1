import ProPage from "@/app/pro/page";
import { previewRedirect } from "@/lib/preview-redirects";
import ProAccessPage from "@/app/prototype/pro-access/page";
import { AppProviders } from "@/components/providers";
import { COMPARISON, returnLabel, safeReturnPath } from "@/data/pro";
import { FEATURE_RULES } from "@/data/learner-access";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => window.location.pathname,
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const PAPER = "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42";

const renderPage = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

beforeEach(() => {
  window.history.replaceState(null, "", "/pro");
});

describe("Pro presentation rules", () => {
  it("adds no restriction to anything open today, and keeps the MCQ solver free", () => {
    const openToday = ["past-papers", "reader", "annotations", "topical-papers", "revision-notes", "course-previews", "mcq-solver"];
    const rows = COMPARISON.flatMap((group) => group.rows);
    for (const row of rows) {
      // Only an owner-confirmed Pro feature that isn't built yet may be "Not included" in Free.
      if (row.free.status === "excluded") {
        expect(FEATURE_RULES[row.id].tier, row.id).toBe("pro");
        // Crash courses are sold separately; interactive topical questions (1B.4), videos (1B.6) and the study assistant (1B.7) are built as Pro prototypes.
        if (!["crash-courses", "topic-questions", "solving-videos", "revision-videos", "study-assistant"].includes(row.id)) expect(FEATURE_RULES[row.id].built, row.id).not.toBe(true);
      }
      if (openToday.includes(row.id)) expect(row.free.status, row.id).toBe("available");
    }
    // Built in 1B.3: open to everyone today, with nothing planned or held back.
    const mcq = rows.find((row) => row.id === "mcq-solver")!;
    expect(mcq.free.status).toBe("available");
    expect(mcq.free.note).toBeUndefined();
  });

  it("only returns to this site's study pages", () => {
    expect(safeReturnPath(`${PAPER}?view=split`)).toBe(`${PAPER}?view=split`);
    expect(safeReturnPath("/courses/igcse-maths")).toBe("/courses/igcse-maths");
    for (const bad of [null, "", "//evil.example/boards", "https://evil.example/boards", "/\\evil.example", "/pro", "javascript:alert(1)", "/admin", `/boards/${"a".repeat(700)}`]) {
      expect(safeReturnPath(bad)).toBeNull();
    }
    expect(returnLabel(PAPER)).toBe("Back to your paper");
    expect(returnLabel("/products")).toBe("Back to products");
    expect(returnLabel("/cart")).toBe("Back to your cart");
    expect(returnLabel("/prototype/pro-access")).toBe("Back to access states");
    expect(returnLabel("/learn/subjects/caie/igcse/mathematics-0580/topics/algebra")).toBe("Back to your topic");
  });

  it("keeps Pro route styles in layers and colours in tokens", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../app/pro/pro.css"), "utf8");
    // The layer order comes before any rule (comments aside).
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "").trimStart().startsWith("@layer theme, base, components, utilities;")).toBe(true);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("the retired /pro page (Batch 4B, owner decision D1)", () => {
  const target = async (query: Record<string, string | string[]>) => {
    try {
      await ProPage({ params: Promise.resolve({}), searchParams: Promise.resolve(query) } as never);
    } catch (error) {
      return (error as Error).message;
    }
    return null;
  };

  it("redirects to the Student Plans, keeping only a known board and level", async () => {
    expect(await target({})).toBe("NEXT_REDIRECT /pricing");
    expect(await target({ session: "pro-2027-06", from: PAPER })).toBe("NEXT_REDIRECT /pricing");
    expect(await target({ board: "caie", level: "igcse" })).toBe("NEXT_REDIRECT /pricing?board=caie&level=igcse");
    expect(await target({ board: "caie", level: "not-a-level" })).toBe("NEXT_REDIRECT /pricing?board=caie");
    expect(await target({ board: "nowhere", level: "igcse" })).toBe("NEXT_REDIRECT /pricing?level=igcse");
    expect(await target({ board: ["caie", "ib"] })).toBe("NEXT_REDIRECT /pricing");
    expect(await target({ duration: "3m" })).toBe("NEXT_REDIRECT /pricing");
  });

  it("sends the old placeholder there too", () => {
    expect(previewRedirect(["pro"])).toBe("/pricing");
  });
});

describe("Pro access states (prototype)", () => {
  beforeEach(() => window.history.replaceState(null, "", "/prototype/pro-access"));

  it("switches between Free, active, ending soon and expired, kept in the URL", async () => {
    renderPage(<ProAccessPage />);
    const states = screen.getByRole("radiogroup", { name: "Sample access state" });
    expect(screen.getByRole("heading", { level: 2, name: "Pro is active until 30 June 2027" })).toBeInTheDocument();
    expect(screen.getByText("June 2027 session pass, bought 20 November 2026.")).toBeInTheDocument();
    expect(screen.getAllByText(/doesn't renew automatically/).length).toBeGreaterThan(0);
    // Exam-session passes are no longer offered (D1): one link to the Student Plans in every state.
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(screen.queryByRole("button", { name: /Choose (another|your exam) session/ })).toBeNull();

    fireEvent.click(within(states).getByRole("radio", { name: "Ending soon" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your November 2026 session pass ends on 14 December 2026" })).toBeInTheDocument();
    expect(screen.getByText("7 days left, that day included.")).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?state=expiring"));

    fireEvent.click(within(states).getByRole("radio", { name: "Expired" }));
    expect(screen.getByRole("heading", { level: 2, name: "Your June 2026 session pass ended on 30 June 2026" })).toBeInTheDocument();
    expect(screen.getByText(/You're back on Free/)).toBeInTheDocument();
    expect(screen.getByText(/Your subjects, study history, free resources and purchases all stay/)).toBeInTheDocument();
    expect(screen.queryByText(/Choose another session/)).toBeNull();
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");

    fireEvent.click(within(states).getByRole("radio", { name: "Free" }));
    expect(screen.getByRole("heading", { level: 2, name: "You're using PapaCambridge free" })).toBeInTheDocument();
    expect(screen.getByText(/Plus, Pro and Ultra are one-time payments for one subject at one exam board and level, with access until 30 June 2027/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
  });

  it("labels the four Pro benefits for a free pass and explains them", async () => {
    window.history.replaceState(null, "", "/prototype/pro-access?state=free");
    renderPage(<ProAccessPage />);
    const tools = screen.getByRole("complementary", { name: "Study tools with this pass" });
    for (const name of ["Past-paper solving videos", "Notes and crash courses", "AI study tools", "Topical past-paper questions"]) {
      expect(within(tools).getByRole("button", { name: new RegExp(`^${name}, Pro`) })).toBeInTheDocument();
    }
    expect(within(tools).getByRole("button", { name: "MCQ solver, free: about this tool" })).toBeInTheDocument();
    fireEvent.click(within(tools).getByRole("button", { name: /^AI study tools, Pro/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Back to access states" })).toBeInTheDocument();
    expect(within(dialog).getByText(/no access is checked/)).toBeInTheDocument();
  });

  it("offers no way to choose or buy a session, only the cart's scenario for an old Pro line", () => {
    renderPage(<ProAccessPage />);
    expect(screen.queryByRole("link", { name: /A session that is no longer on sale|A link from before sessions/ })).toBeNull();
    expect(screen.getByRole("link", { name: /A Pro line still in a cart/ })).toHaveAttribute("href", "/cart");
    expect(document.querySelector('a[href="/pro"], a[href^="/pro?"], a[href^="/pro#"]')).toBeNull();
  });
});
