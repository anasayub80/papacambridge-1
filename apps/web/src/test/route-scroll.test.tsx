import RootLayout from "@/app/layout";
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
