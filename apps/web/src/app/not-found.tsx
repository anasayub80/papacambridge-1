import { NotFoundBody } from "@/components/states/not-found-copy";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <section className="nf ph ph--center" aria-labelledby="nf-heading">
      <div className="wrap ph__grid">
        <div className="ph__copy">
          <p className="eyebrow">Error 404</p>
          <h1 id="nf-heading">Page not found</h1>
          <NotFoundBody />
        </div>
      </div>
    </section>
  );
}
