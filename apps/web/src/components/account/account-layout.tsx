"use client";

import { routes } from "@/lib/routes";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { ACCOUNT_NAV_GROUPS, GUARDIANS_SECTION, activeAccountSection } from "./account-nav";

/*
 * Parents and guardians has a route group of its own (1B.12B, for its 404), so moving between it and
 * another section mounts this column again. The column link that was used keeps focus then, as it does
 * when the column stays mounted. Only on a fresh mount, only for that link and only once.
 */
let usedLink: string | null = null;

/*
 * The account area's frame (Phase 1B.10A), after the reference account app's settings layout: a
 * quiet column of grouped links beside a readable content column. The learner shell stays as it
 * is; this column appears only when the content area is wide enough for both (a container query),
 * so narrow screens never show two sidebars. There the overview is the list (drill down) and each
 * section starts with a link back to it (an order, to the order list).
 */
export function AccountLayout({ children, back = true }: { children: ReactNode; back?: boolean }) {
  const pathname = usePathname();
  const active = activeAccountSection(pathname);
  const path = (pathname ?? "").replace(/\/+$/, "");
  // An order goes back to the list; a receipt has its own link back to its order.
  const inOrder = active === "orders" && path !== routes.learnOrders();
  const backTo =
    !back || active === "overview" || (inOrder && path.endsWith("/receipt"))
      ? null
      : inOrder
        ? { href: routes.learnOrders(), label: "Orders and receipts" }
        : // A request, a parent or guardian, or the code page goes back to Parents and guardians (1B.12B).
          GUARDIANS_SECTION && active === "guardians" && path !== GUARDIANS_SECTION.href
          ? { href: GUARDIANS_SECTION.href, label: GUARDIANS_SECTION.label }
          : { href: routes.learnSettings(), label: "Settings" };
  const navRef = useRef<HTMLElement>(null);
  const fresh = useRef(true);
  useEffect(() => {
    const href = usedLink;
    usedLink = null;
    const mounted = fresh.current;
    fresh.current = false;
    if (!mounted || !href || href !== path) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    [...(navRef.current?.querySelectorAll("a") ?? [])].find((link) => link.getAttribute("href") === href)?.focus();
  }, [path]);
  return (
    <div className="acc" data-section={active ?? undefined}>
      <nav ref={navRef} className="acc__nav" aria-label="Settings and account">
        {ACCOUNT_NAV_GROUPS.map((group) => (
          <div key={group.id} className="acc__group">
            {group.title ? <p className="acc__group-title">{group.title}</p> : null}
            <ul>
              {group.items.map((item) => (
                <li key={item.id}>
                  <Link
                    className="acc__link"
                    href={item.href}
                    aria-current={item.id === active ? (path === item.href ? "page" : "location") : undefined}
                    onClick={() => {
                      usedLink = item.href;
                    }}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="acc__main">
        {backTo ? (
          <Link className="acc__back" href={backTo.href} data-to-settings={backTo.href === routes.learnSettings() ? "" : undefined}>
            <ChevronLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
            {backTo.label}
          </Link>
        ) : null}
        {children}
      </div>
    </div>
  );
}
