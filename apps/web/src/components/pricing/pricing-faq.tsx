import { ProFaq } from "@/components/pro/pro-faq";
import { PRICING_FAQS, STUDENT_PLANS } from "@/data/pricing";
import { routes } from "@/lib/routes";
import Link from "next/link";

/*
 * Pricing questions, adapted from the reference pricing page's FAQ band: a soft band, a centred title,
 * the accordion (the site's shared one, with Expand all) and "Read all questions" beside two side
 * cards. Answers come from `PRICING_FAQS` in `data/pricing.ts`.
 */
export function PricingFaq() {
  return (
    <section className="prc-faq" id="faq" aria-labelledby="prc-faq-heading">
      <div className="wrap">
        <h2 id="prc-faq-heading" className="prc-faq__title reveal">
          {STUDENT_PLANS} questions
        </h2>
        <div className="prc-faq__grid">
          <div className="prc-faq__main reveal">
            <ProFaq items={PRICING_FAQS} />
            <Link className="btn btn--outline" href={routes.help()}>
              Read all questions
            </Link>
          </div>
          <aside className="prc-faq__side" aria-label="More help">
            <div className="prc-side reveal d1">
              <h3>Free to start</h3>
              <p>Past papers and MCQ practice are free, with no Student Plan or account needed.</p>
              <Link className="btn btn--outline btn--sm" href={routes.mcq()}>
                Try MCQ practice
              </Link>
            </div>
            <div className="prc-side reveal d2">
              <h3>Study packs are separate</h3>
              <p>Study packs are chosen one at a time, each with its own options. They are not {STUDENT_PLANS}.</p>
              <Link className="btn btn--outline btn--sm" href={routes.products()}>
                Browse study packs
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
