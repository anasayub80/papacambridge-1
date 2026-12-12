"use client";

import { routes } from "@/lib/routes";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NotFoundCopy {
  readonly lede: string;
  readonly primary: { readonly href: string; readonly label: string };
  readonly secondary: { readonly href: string; readonly label: string };
}

/** What a missing page most likely was, from the first part of its address. */
export function notFoundCopy(pathname: string | null): NotFoundCopy {
  const [, first = "", second = ""] = (pathname ?? "/").split("/");
  // Under /prototype only the course player is a course; other prototype pages get the general copy.
  switch (first === "prototype" && second !== "course-player" ? "" : first) {
    case "products":
      return {
        lede: "This study pack isn’t in the preview. It may have been renamed, or the link may be incomplete.",
        primary: { href: routes.products(), label: "Browse study packs" },
        secondary: { href: routes.wishlist(), label: "Your wishlist" },
      };
    case "courses":
    case "prototype":
      return {
        lede: "This course isn’t in the preview. It may have been renamed, or the link may be incomplete.",
        primary: { href: routes.courses(), label: "Explore courses" },
        secondary: { href: routes.search(), label: "Search" },
      };
    case "legal":
      return {
        lede: "That policy doesn’t exist. The draft terms, privacy, refund and cookie notices are listed in the footer.",
        primary: { href: routes.legal("terms"), label: "Draft terms of use" },
        secondary: { href: routes.help(), label: "Help centre" },
      };
    default:
      return {
        lede: "This board, qualification, subject or page isn’t in the preview. Choose a board, or search by subject name or code.",
        primary: { href: routes.boards(), label: "Browse exam boards" },
        secondary: { href: routes.search(), label: "Search" },
      };
  }
}

/** The 404 page's body, matched to the kind of page that was asked for. */
export function NotFoundBody() {
  const copy = notFoundCopy(usePathname());
  return (
    <>
      <p className="ph__lede">{copy.lede}</p>
      <div className="ph__ctas">
        <Link className="btn btn--primary" href={copy.primary.href}>
          {copy.primary.label}
          <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
        <Link className="btn btn--outline" href={copy.secondary.href}>
          {copy.secondary.label}
        </Link>
      </div>
    </>
  );
}
