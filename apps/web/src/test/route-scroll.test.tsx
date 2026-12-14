import RootLayout from "@/app/layout";
import { useArrivalFocus } from "@/lib/arrival-focus";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

describe("route changes open the new page at the top without a visible slide", () => {
  it("opts the root <html> into Next.js's smooth-scroll override while globals.css scrolls smoothly", () => {
    // Next.js 16 leaves CSS `scroll-behavior: smooth` active during navigation unless <html> carries
    // data-scroll-behavior="smooth"; without it every link click animates up from the old position.
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(/scroll-behavior:\s*smooth/);

    const html = RootLayout({ children: null }) as ReactElement<Record<string, unknown>>;
    expect(html.type).toBe("html");
    expect(html.props["data-scroll-behavior"]).toBe("smooth");
  });
});

describe("focus after a route change (QA-21)", () => {
  function Page({ ready = true }: { ready?: boolean }) {
    useArrivalFocus("arrival-title", ready);
    return (
      <h1 id="arrival-title" tabIndex={-1}>
        New page
      </h1>
    );
  }

  it("moves focus from <body> to the new page's heading", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "New page" })).toHaveFocus();
  });

  it("waits until the page is ready, and never takes focus from a control in use", () => {
    const { rerender } = render(
      <>
        <button type="button">Kept</button>
        <Page ready={false} />
      </>,
    );
    expect(document.activeElement).toBe(document.body);
    screen.getByRole("button", { name: "Kept" }).focus();
    rerender(
      <>
        <button type="button">Kept</button>
        <Page ready />
      </>,
    );
    expect(screen.getByRole("button", { name: "Kept" })).toHaveFocus();
  });
});
