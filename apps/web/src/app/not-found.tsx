import { NotFoundBody } from "@/components/states/not-found-copy";
import type { Metadata } from "next";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const metadata: Metadata = NOT_FOUND_METADATA;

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
