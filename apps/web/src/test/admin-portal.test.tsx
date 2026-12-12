import { ADMIN_RAIL_ATTRIBUTE, ADMIN_RAIL_KEY } from "@/components/admin/admin-context";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminDashboard } from "@/components/admin/dashboard";
import { ReviewQueue } from "@/components/admin/review-queue";
import { AppProviders } from "@/components/providers";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { isAdminPath } from "@/lib/admin-paths";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The admin prototype (Phase 1C.1B to 1C.1D, approved 12 Dec 2026): the shell and its navigation,
 * the role preview that only hides, the dashboard's three sections and honest planned actions, and
 * the shared list components on the review queue (tabs, filters, sorting, selection, pages, row
 * menus, confirmations, the detail panel and its review form). Synthetic data only.
 */

const nav = vi.hoisted(() => ({ pathname: "/admin", search: "", push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

function renderAdmin(pathname: string, page: ReactNode = <p>page body</p>, search = "") {
  nav.pathname = pathname;
  nav.search = search;
  return render(
    <AppProviders>
      <AdminShell>{page}</AdminShell>
    </AppProviders>,
  );
}

const sidebar = () => screen.getByRole("complementary", { name: "Sidebar" });
const preview = (role: string, data = "ready") => window.sessionStorage.setItem("pc_admin_preview_v1", JSON.stringify({ role, data }));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.documentElement.removeAttribute(ADMIN_RAIL_ATTRIBUTE);
});

describe("admin paths", () => {
  it("hides the public header and footer and leaves the main landmark to the admin shell", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/review")).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath("/learn")).toBe(false);
    nav.pathname = "/admin/review";
    render(
      <>
        <SiteChrome>
          <header>public header</header>
        </SiteChrome>
        <SiteMain>
          <p>content</p>
        </SiteMain>
      </>,
    );
    expect(screen.queryByText("public header")).not.toBeInTheDocument();
    expect(screen.queryByRole("main")).not.toBeInTheDocument();
  });
});

describe("admin shell", () => {
  it("renders the landmarks, one navigation list, the breadcrumb and the sample staff member", async () => {
    renderAdmin("/admin/review");
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    const side = sidebar();
    const list = within(side).getByRole("navigation", { name: "Admin" });
    expect(within(list).getAllByRole("link")).toHaveLength(12);
    const current = within(list).getByRole("link", { current: "page" });
    expect(current).toHaveAttribute("href", "/admin/review");
    expect(current).toHaveTextContent(/^Review and publishing,\s*20\s*waiting$/);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
    expect(within(crumbs).getByText("Review and publishing")).toHaveAttribute("aria-current", "page");
    expect(within(side).getByRole("button", { name: "Staff account menu, Prototype reviewer, Owner preview" })).toBeInTheDocument();
    // Reviewer controls: development builds only, loaded on demand.
    expect(await screen.findByRole("button", { name: "Prototype: reviewer controls" })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("folds to the icon rail with the button or [ and keeps the choice on this device", () => {
    renderAdmin("/admin");
    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(window, { key: "[" });
    expect(document.documentElement).toHaveAttribute(ADMIN_RAIL_ATTRIBUTE);
    expect(window.localStorage.getItem(ADMIN_RAIL_KEY)).toBe("rail");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    // Not while typing.
    const field = document.createElement("input");
    document.body.append(field);
    fireEvent.keyDown(field, { key: "[" });
    expect(document.documentElement).toHaveAttribute(ADMIN_RAIL_ATTRIBUTE);
    field.remove();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(document.documentElement).not.toHaveAttribute(ADMIN_RAIL_ATTRIBUTE);
    expect(window.localStorage.getItem(ADMIN_RAIL_KEY)).toBeNull();
  });

  it("restores a saved rail when the shell mounts after a client-side navigation", () => {
    window.localStorage.setItem(ADMIN_RAIL_KEY, "rail");
    renderAdmin("/admin");
    expect(document.documentElement).toHaveAttribute(ADMIN_RAIL_ATTRIBUTE);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("opens the full navigation in a drawer that closes on Escape", async () => {
    renderAdmin("/admin");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const drawer = await screen.findByRole("dialog", { name: "Navigation" });
    expect(within(drawer).getByRole("navigation", { name: "Admin, drawer" })).toBeInTheDocument();
    fireEvent.keyDown(drawer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument());
  });

  it("previews a role by hiding what it would not use, and says so instead of showing a hidden page", () => {
    preview("support");
    renderAdmin("/admin/questions");
    const links = within(sidebar()).getAllByRole("link").map((link) => link.textContent);
    expect(links.join(" ")).not.toMatch(/Question bank|Past papers|Review and publishing|Staff and permissions/);
    expect(links.join(" ")).toMatch(/Students/);
    expect(screen.queryByText("page body")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Question bank" })).toBeInTheDocument();
    expect(screen.getByText(/In production, the server decides who can open what/)).toBeInTheDocument();
  });

  it("never takes its identity from the learner demo account", () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderAdmin("/admin");
    expect(screen.queryByText(new RegExp(SAMPLE_STUDENT.name))).not.toBeInTheDocument();
    expect(within(sidebar()).getByText("Prototype reviewer")).toBeInTheDocument();
  });

  it("searches pages and sample content from the top bar", async () => {
    renderAdmin("/admin");
    fireEvent.click(screen.getByRole("button", { name: "Search the admin" }));
    const input = await screen.findByRole("combobox");
    fireEvent.change(input, { target: { value: "Q-PHY-1040" } });
    const option = await screen.findByRole("option", { name: /Speed–time graph/ });
    expect(option.closest("a") ?? option.querySelector("a") ?? option).toBeInTheDocument();
    expect(screen.getByText(/Searching students and orders comes with those modules/)).toBeInTheDocument();
  });
});

describe("admin dashboard", () => {
  it("shows the three sections from sample data, with no revenue or growth figures", () => {
    renderAdmin("/admin", <AdminDashboard />);
    const main = screen.getByRole("main");
    for (const name of ["Needs attention", "Quick actions", "Recent activity"]) expect(within(main).getByRole("region", { name })).toBeInTheDocument();
    expect(within(main).getAllByText("Sample data").length).toBeGreaterThan(0);
    const questions = within(main).getByRole("link", { name: /Questions awaiting review/ });
    expect(questions).toHaveAttribute("href", "/admin/review?type=questions");
    expect(main.textContent).not.toMatch(/revenue|conversion|growth|\$\d/i);
  });

  it("opens an honest not-built dialog for planned quick actions, and returns focus", async () => {
    renderAdmin("/admin", <AdminDashboard />);
    const action = screen.getByRole("button", { name: /Add past paper/ });
    action.focus();
    fireEvent.click(action);
    const dialog = await screen.findByRole("dialog", { name: "Add past paper" });
    expect(dialog).toHaveTextContent(/not built yet, so nothing was created or changed/);
    expect(dialog).toHaveTextContent("1C.3");
    fireEvent.click(within(dialog).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(action).toHaveFocus());
  });

  it("loads each section on its own: loading, failing with a retry, or empty", () => {
    preview("owner", "loading");
    const { unmount } = renderAdmin("/admin", <AdminDashboard />);
    expect(screen.getAllByRole("status", { busy: true }).length).toBeGreaterThan(0);
    // The quick actions do not wait for data.
    expect(screen.getByRole("button", { name: /Add past paper/ })).toBeInTheDocument();
    unmount();

    preview("owner", "error");
    const second = renderAdmin("/admin", <AdminDashboard />);
    const activity = screen.getByRole("region", { name: "Recent activity" });
    fireEvent.click(within(activity).getByRole("button", { name: /Try again/ }));
    expect(within(activity).getAllByRole("link").length).toBeGreaterThan(1);
    second.unmount();

    preview("owner", "empty");
    renderAdmin("/admin", <AdminDashboard />);
    expect(within(screen.getByRole("region", { name: "Needs attention" })).queryAllByRole("link")).toHaveLength(0);
  });
});

describe("review queue (shared admin components)", () => {
  const table = () => screen.getByRole("table");
  const bodyRows = () => within(table()).getAllByRole("row").slice(1);

  it("lists the first page of items awaiting review with tab counts", () => {
    renderAdmin("/admin/review", <ReviewQueue />);
    expect(screen.getByRole("heading", { level: 1, name: "Review and publishing" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Needs review,\s*20$/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /^All content,\s*41$/ })).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByText("1–10 of 20")).toBeInTheDocument();
  });

  it("sorts, pages, filters and searches, keeping the state in the address bar", () => {
    vi.useFakeTimers();
    const replace = vi.spyOn(window.history, "replaceState");
    renderAdmin("/admin/review", <ReviewQueue />);
    fireEvent.click(within(table()).getByRole("button", { name: /^Title/ }));
    expect(within(table()).getByRole("columnheader", { name: /^Title/ })).toHaveAttribute("aria-sort", "ascending");
    const titles = bodyRows().map((row) => within(row).getAllByRole("button")[0]!.textContent!);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("11–20 of 20")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    act(() => vi.runOnlyPendingTimers());
    expect(String(replace.mock.calls.at(-1)?.[2])).toMatch(/sort=title.*page=2|page=2.*sort=title/);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search by title or ID" }), { target: { value: "Q-PHY-1040" } });
    expect(bodyRows()).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by title or ID" }), { target: { value: "nothing like this" } });
    expect(screen.getByText("Nothing matches these filters")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]!);
    expect(bodyRows()).toHaveLength(10);
    replace.mockRestore();
  });

  it("reads its filters and open item from a link", async () => {
    renderAdmin("/admin/review", <ReviewQueue />, "tab=all&type=video&item=V-BIO-1229");
    expect(screen.getByRole("tab", { name: /All content/ })).toHaveAttribute("aria-selected", "true");
    for (const row of bodyRows()) expect(row).toHaveTextContent("Video");
    expect(await screen.findByRole("dialog", { name: "Solution: Monohybrid cross ratios" })).toBeInTheDocument();
  });

  it("selects rows on the page, with a mixed select-all and a selection bar", () => {
    renderAdmin("/admin/review", <ReviewQueue />);
    // One in the header row, one above the stacked list (CSS shows one at a time; jsdom has no layout).
    const [all, stackedAll] = screen.getAllByRole("checkbox", { name: "Select all on this page" });
    fireEvent.click(within(bodyRows()[0]!).getByRole("checkbox"));
    expect(all).toHaveAttribute("aria-checked", "mixed");
    expect(stackedAll).toHaveAttribute("aria-checked", "mixed");
    expect(screen.getByRole("region", { name: "Selection" })).toHaveTextContent("1 selected");
    fireEvent.click(all!);
    expect(screen.getByRole("region", { name: "Selection" })).toHaveTextContent("10 selected");
    expect(stackedAll).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(screen.queryByRole("region", { name: "Selection" })).not.toBeInTheDocument();
  });

  it("archives from the row menu only after a confirmation that starts on Cancel", async () => {
    renderAdmin("/admin/review", <ReviewQueue />);
    const first = bodyRows()[0]!;
    const title = within(first).getAllByRole("button")[0]!.textContent!;
    fireEvent.click(within(first).getByRole("button", { name: `Actions for ${title}` }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Archive/ }));
    const confirm = await screen.findByRole("alertdialog", { name: "Archive this item?" });
    await waitFor(() => expect(within(confirm).getByRole("button", { name: "Cancel" })).toHaveFocus());
    fireEvent.click(within(confirm).getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(screen.getByText("Archived in this preview only. Nothing was saved.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Needs review,\s*19$/ })).toBeInTheDocument();
  });

  it("validates a review decision and asks before discarding unsaved work", async () => {
    renderAdmin("/admin/review", <ReviewQueue />, "item=Q-PHY-1040&view=review");
    const panel = await screen.findByRole("dialog", { name: "Speed–time graph, part (b)" });
    fireEvent.click(within(panel).getByRole("button", { name: "Save decision" }));
    expect(within(panel).getByText("Choose Approve or Request changes.")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("radio", { name: "Request changes" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Save decision" }));
    const comment = within(panel).getByRole("textbox", { name: /Comment for the editor/ });
    expect(comment).toHaveAttribute("aria-invalid", "true");
    expect(comment.getAttribute("aria-describedby")).toMatch(/-error/);
    fireEvent.change(comment, { target: { value: "Check the units." } });
    expect(within(panel).getByText("Unsaved changes")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Cancel" }));
    const discard = await screen.findByRole("alertdialog", { name: "Discard your review?" });
    fireEvent.click(within(discard).getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(within(panel).getByRole("textbox", { name: /Comment for the editor/ })).toHaveValue("Check the units.");
  });

  it("approves a question only after the reviewer confirms an independent key check", async () => {
    renderAdmin("/admin/review", <ReviewQueue />, "item=Q-PHY-1040&view=review");
    const panel = await screen.findByRole("dialog", { name: "Speed–time graph, part (b)" });
    fireEvent.click(within(panel).getByRole("radio", { name: "Approve" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Save decision" }));
    expect(within(panel).getByText("Confirm you checked the answer key against the mark scheme.")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("checkbox", { name: /I checked the answer key/ }));
    fireEvent.click(within(panel).getByRole("button", { name: "Save decision" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Approved in this preview only. Nothing was saved.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Ready to publish,\s*8$/ })).toBeInTheDocument();
  });
});
