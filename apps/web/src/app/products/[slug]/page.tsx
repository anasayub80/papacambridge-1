import { PackFacts } from "@/components/content-review/pack-facts";
import { Breadcrumbs, PrototypeNote } from "@/components/discovery/page-intro";
import { ProductRevisionNotesSection } from "@/components/notes/revision-notes-list";
import { ProductSolvedPapersSection } from "@/components/papers/solved/yearly-solved-list";
import { BuyBox } from "@/components/store/buy-box";
import { ProductGallery, type GalleryParts } from "@/components/store/product-gallery";
import { PurchaseProvider } from "@/components/store/purchase";
import { PairingSection, RelatedSection } from "@/components/store/recommendations";
import { StickyBuyBar } from "@/components/store/sticky-buy-bar";
import { getBoardTerms } from "@/data/curriculum";
import { getPastPapers, hasPastPapers } from "@/data/past-papers";
import { PLANS_COMPARE_HREF } from "@/data/pricing";
import { getProduct, getProducts, getProductType, productAiMarking, toConfiguredProduct } from "@/data/products";
import { sectionOf } from "@/data/resource-catalog";
import { currentProductAddress } from "@/data/compiled-past-papers";
import { REVISION_NOTES_ID } from "@/data/revision-notes-product";
import { currentSolvedProductAddress, YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { priceSummary } from "@/lib/commerce/configuration";
import { recommendationPool } from "@/lib/commerce/recommend";
import { choiceGroups } from "@/lib/commerce/selection";
import { subjectLabelOf } from "@/lib/commerce/store-product";
import { getRevisionNotesForProduct } from "@/lib/revision-notes/store";
import { routes } from "@/lib/routes";
import { getSolvedPapersForProduct } from "@/lib/yearly-solved-papers/store";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";
import "../../boards/[board]/[qualification]/[subject]/yearly-solved-papers/[item]/solved.css";
import "@/components/notes/supplied-notes.css";
import "../store.css";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/products/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return NOT_FOUND_METADATA;
  const type = getProductType(product.type);
  // One stable URL per product (owner brief, 14 Dec 2026, §5): options, edits and links never make a second page.
  return {
    title: `${product.title} · ${product.boardCode} ${product.qualification.name}`,
    description: `${type.description} ${sectionOf(product.type).title} for ${product.boardCode} ${product.qualification.name} ${product.subject.name}${product.subject.code ? ` ${product.subject.code}` : ""}. Sample product in this prototype.`,
    alternates: { canonical: routes.product(product.slug) },
  };
}

/**
 * The product page (storefront redesign, 12 Dec 2026): gallery and purchase column first, then
 * "Complete your revision", the product information as expandable sections, and related products.
 * The recommendation pool is worked out here, so the page's client parts never load the catalog.
 * The pack's configuration (options, variations, prices) comes from data/products.ts: synthetic
 * fixtures with PC_FIXTURES=1, nothing otherwise until owner-confirmed data is imported, so an
 * ordinary build says the pack can't be bought yet. `?edit=<cart line id>` reopens a cart line's
 * choices ("Edit options" in the cart). A Compiled Past Papers address from before the rename
 * (`…-compiled-yearly`) moves to today's for good (308), its query kept; so does a Solved Past Papers
 * address from before the split (`…-solved-papers`), to the Yearly or Topical product its `?type=` or
 * `?edit=` line names, else Yearly (data/solved-past-papers.ts).
 */
export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const moved = currentProductAddress(slug, query) ?? currentSolvedProductAddress(slug, query);
  if (moved) permanentRedirect(moved);
  const found = getProduct(slug);
  if (!found) notFound();
  const { edit } = query;

  const product = toConfiguredProduct(found);
  const config = product.configuration;
  const type = getProductType(found.type);
  // The catalogue category it is listed in.
  const section = sectionOf(found.type);
  const terms = getBoardTerms(found.board);
  const { subject, qualification } = found;
  const pool = recommendationPool(found, getProducts()).map(toConfiguredProduct);
  const label = subjectLabelOf(product);
  const choices = config ? choiceGroups(config) : [];
  const fixture = config?.source.kind === "fixture";
  const solvedPapers = found.type === YEARLY_SOLVED_ID ? getSolvedPapersForProduct(found.slug) : [];
  const suppliedNotes = found.type === REVISION_NOTES_ID ? getRevisionNotesForProduct(found.slug) : null;

  return (
    <div className="wrap pg spdp-pg">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Products", href: routes.products() },
          { label: section.title, href: routes.products({ type: section.id }) },
          { label: product.title },
        ]}
      />
      <PurchaseProvider product={product} {...(typeof edit === "string" ? { editId: edit } : {})}>
        <div className="spdp">
          <ProductGallery product={product} sampleParts={samplePartsOf(found)} />
          <BuyBox
            description={type.description}
            subjectHref={routes.subject(found.board, qualification.slug, subject.slug)}
            categoryHref={routes.products({ type: section.id })}
            plansHref={PLANS_COMPARE_HREF}
            aiMarking={productAiMarking(found)}
          />
        </div>

        {solvedPapers.length > 0 ? (
          <ProductSolvedPapersSection
            subjectName={label}
            papers={solvedPapers}
            listHref={routes.yearlySolvedPapers(found.board, qualification.slug, subject.slug)}
            productHref={routes.product(found.slug)}
          />
        ) : null}

        {suppliedNotes ? <ProductRevisionNotesSection group={suppliedNotes} /> : null}

        <PairingSection pool={pool} />

        <section className="sinfo" aria-labelledby="info-heading">
          <h2 id="info-heading" className="sinfo__title">
            Product information
          </h2>
          <InfoSection title="Overview" open>
            <p>{type.description}</p>
            <p className="sample-note">
              Sample description. The real contents depend on the {terms.syllabusTerm.toLowerCase()}, the papers and the rights
              PapaCambridge holds.
            </p>
          </InfoSection>
          <InfoSection title="What’s included">
            <ul className="checks">
              {found.contents.map((line) => (
                <li key={line}>
                  <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            {config?.includes?.length ? (
              <ul className="checks">
                {config.includes.map((line) => (
                  <li key={line}>
                    <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {choices.length > 0 ? (
              <>
                <p>You choose:</p>
                <dl className="sinfo__opts">
                  {choices.map((group) => (
                    <div key={group.id}>
                      <dt>{group.label}</dt>
                      <dd>{group.values.map((value) => value.label).join(", ")}</dd>
                    </div>
                  ))}
                </dl>
                {config && priceSummary(config).kind === "from" ? (
                  <p>The price depends on the options you choose; the buy box shows the exact price once they are chosen.</p>
                ) : null}
              </>
            ) : config ? null : (
              <p>This product&rsquo;s options and prices aren&rsquo;t published yet, so it can&rsquo;t be bought.</p>
            )}
            {hasPastPapers(subject) ? (
              <p>
                <Link className="link-arrow" href={routes.pastPapers(found.board, qualification.slug, subject.slug)}>
                  Read {label} past papers online
                  <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </p>
            ) : null}
          </InfoSection>
          <InfoSection title="Access and delivery">
            {config?.delivery || config?.access ? (
              <>
                {config.delivery ? <p>{config.delivery}</p> : null}
                {config.access ? <p>{config.access}</p> : null}
              </>
            ) : (
              <p>
                Not decided yet: the file format, how and when the product is delivered, preview pages and refunds. This page shows only
                what is known.
              </p>
            )}
            <p>
              {found.type === "predicted-papers"
                ? "Predicted Papers aren’t included in any Student Plan: buy them on their own, or add them to a plan at the same price. "
                : "You can buy this product on its own, with or without a Student Plan. "}
              (<Link href={PLANS_COMPARE_HREF}>See the Student Plans</Link>.) A product you buy stays in My Library.
            </p>
            <p>Demo checkout only: the cart and demo checkout show sample prices in US dollars, and nothing is charged.</p>
          </InfoSection>
        </section>

        {/* Real-content review mode only (PC_CONTENT_REVIEW=1 in next dev): renders nothing otherwise. */}
        <PackFacts productSlug={product.slug} />

        <RelatedSection pool={pool} />
        <StickyBuyBar />
      </PurchaseProvider>

      <PrototypeNote>
        {fixture
          ? "Prototype: this product's options, sample prices (in US dollars), availability and package contents are a synthetic test fixture, not PapaCambridge's catalog. "
          : "Prototype: this product and its cover are sample data, and its options and prices aren't published yet. "}
        Recommendations follow the product&rsquo;s syllabus and category only.
      </PrototypeNote>
    </div>
  );
}

/**
 * The papers a pack's sample contents cover ("One per paper", "Every paper"), drawn side by side in
 * the gallery while the pack has no configuration (owner, 12 Dec 2026: keep the third image).
 * Revision Notes have no papers. Sample artwork only: it never offers these as options.
 */
function samplePartsOf(product: NonNullable<ReturnType<typeof getProduct>>): GalleryParts | undefined {
  const collection = product.type === "notes-and-books" ? null : getPastPapers(product.subject);
  if (!collection) return undefined;
  const term = collection.componentTerm;
  const papers = [...new Set(collection.papers.map((paper) => paper.paper))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  return { name: `${term}s`, items: papers.map((paper) => ({ id: paper, label: `${term} ${paper}` })) };
}

/** One expandable section (native details, so it works without JavaScript and with the keyboard). */
function InfoSection({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="sinfo__item" open={open}>
      <summary className="sinfo__sum">
        <h3>{title}</h3>
        <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </summary>
      <div className="sinfo__body">{children}</div>
    </details>
  );
}
