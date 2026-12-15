"use client";

import { ThemeToggle } from "@/components/header/theme-toggle";
import { useCart } from "@/context/cart-provider";
import { safeNextPath } from "@/lib/next-path";
import { PLAN_CHECKOUT_PATH, planReviewFromSearch } from "@/lib/plan-checkout";
export { FOCUSED_PATHS, isFocusedPath } from "@/lib/focused-paths";
import { routes } from "@/lib/routes";
import { BrandMark } from "@papacambridge/ui";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

function BackLink() {
  const pathname = usePathname() ?? "";
  const search = useSearchParams();
  const { count } = useCart();
  if (pathname === routes.checkoutConfirmation()) {
    return (
      <Link className="fs__back" href="/">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span className="fs__long">PapaCambridge home</span>
        <span className="fs__short">Home</span>
      </Link>
    );
  }
  if (pathname === PLAN_CHECKOUT_PATH) {
    // The Student Plan demo checkout (fixture environment only) came from the plans page, not the cart.
    return (
      <Link className="fs__back" href={planReviewFromSearch(search)}>
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span className="fs__long">Back to plans</span>
        <span className="fs__short">Plans</span>
      </Link>
    );
  }
  if (pathname.startsWith(routes.checkout())) {
    return (
      <Link className="fs__back" href={routes.cart()}>
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span className="fs__long">
          Back to cart<span className="fs__count pc-tabular">{count > 0 ? ` (${count})` : ""}</span>
        </span>
        <span className="fs__short">Cart</span>
      </Link>
    );
  }
  const next = safeNextPath(search.get("next"));
  return (
    <Link className="fs__back" href={next ?? "/"}>
      <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <span className="fs__long">{next ? "Back" : "Back to PapaCambridge"}</span>
      <span className="fs__short">Back</span>
    </Link>
  );
}

/**
 * The focused shell for checkout and the account screens: the official logo (a link home), one way
 * back, the theme toggle, and a short footer with help and the policy drafts. No menus, search or
 * marketing, so the student can finish the task; nothing in it blocks leaving.
 */
export function FocusShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const checkout = pathname.startsWith(routes.checkout());
  return (
    <div className="fs">
      <header className="fs__bar">
        <div className="fs__inner">
          <Link href="/" className="fs__brand" aria-label="PapaCambridge home">
            <BrandMark size="responsive" />
          </Link>
          <span className="fs__tag tag tag--amber">{checkout ? "Demo checkout" : "Demo account"}</span>
          <div className="fs__right">
            <Suspense fallback={<span className="fs__back" aria-hidden="true" />}>
              <BackLink />
            </Suspense>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="fs__main">{children}</div>
      <footer className="fs__foot">
        <div className="fs__inner">
          <p>Prototype: nothing you enter here is sent, stored on a server or charged.</p>
          <nav aria-label="Help and policies">
            <Link href={routes.help()}>Help</Link>
            <Link href={routes.contact()}>Contact</Link>
            <Link href={routes.legal("terms")}>Terms (draft)</Link>
            <Link href={routes.legal("privacy")}>Privacy (draft)</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
