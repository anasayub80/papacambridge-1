import { routes } from "@/lib/routes";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="nf ph ph--center" aria-labelledby="nf-heading">
      <div className="wrap ph__grid">
        <div className="ph__copy">
          <p className="eyebrow">Error 404</p>
          <h1 id="nf-heading">Page not found</h1>
          <p className="ph__lede">
            This board, qualification or subject isn&apos;t in the prototype. Choose a board, or search by subject name
            or code.
          </p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={routes.boards()}>
              Browse exam boards
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link className="btn btn--outline" href={routes.search()}>
              Search
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
