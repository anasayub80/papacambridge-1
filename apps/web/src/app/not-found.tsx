import { routes } from "@/lib/routes";
import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col items-center px-4 py-20 text-center sm:py-28">
      <SearchX className="h-7 w-7 text-muted" strokeWidth={1.75} aria-hidden="true" />
      <h1 className="mt-4 text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-text">
        Page not found
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-text-secondary">
        This board, qualification or subject isn&apos;t in the prototype. Choose a board, or search by
        subject name or code.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href={routes.boards()}
          className="inline-flex h-10 items-center rounded-[var(--radius-sm)] bg-accent px-4 text-[14px] font-semibold text-accent-ink hover:bg-accent-hover"
        >
          Browse exam boards
        </Link>
        <Link
          href={routes.search()}
          className="inline-flex h-10 items-center rounded-[var(--radius-sm)] border border-border bg-surface px-4 text-[14px] font-medium text-text hover:bg-hover"
        >
          Search
        </Link>
      </div>
    </div>
  );
}
