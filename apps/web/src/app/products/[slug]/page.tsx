import { Breadcrumbs, PrototypeNote } from "@/components/discovery/page-intro";
import { BuyBox } from "@/components/store/buy-box";
import { ProductGallery } from "@/components/store/product-gallery";
import { PurchaseProvider } from "@/components/store/purchase";
import { PairingSection, RelatedSection } from "@/components/store/recommendations";
import { StickyBuyBar } from "@/components/store/sticky-buy-bar";
import { getBoardTerms } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { PLANS_COMPARE_HREF } from "@/data/pricing";
import { getProduct, getProductType, getStoreProducts, toStoreProduct } from "@/data/products";
import { recommendationPool } from "@/lib/commerce/recommend";
import { subjectLabelOf } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../store.css";

type Props = PageProps<"/products/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  return {
    title: `${product.title} · ${product.boardCode} ${product.qualification.name}`,
    description: `Sample study pack page for ${product.title} (${product.boardCode} ${product.qualification.name}).`,
  };
}

/**
 * The product page (storefront redesign, 12 Dec 2026): gallery and purchase column first, then
 * "Complete your revision", the product information as expandable sections, and related products.
 * The recommendation pool is worked out here, so the page's client parts never load the catalog.
 */
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const found = getProduct(slug);
  if (!found) notFound();

  const product = toStoreProduct(found);
  const type = getProductType(found.type);
  const terms = getBoardTerms(found.board);
  const { subject, qualification } = found;
  const pool = recommendationPool(product, getStoreProducts());
  const label = subjectLabelOf(product);
  const optionsNoun = product.optionsLabel.toLowerCase();

  return (
    <div className="wrap pg spdp-pg">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Study packs", href: routes.products() },
          { label: type.title, href: routes.products({ type: found.type }) },
          { label: product.title },
        ]}
      />
      <PurchaseProvider product={product}>
        <div className="spdp">
          <ProductGallery product={product} />
          <BuyBox
            description={type.description}
            subjectHref={routes.subject(found.board, qualification.slug, subject.slug)}
            categoryHref={routes.products({ type: found.type })}
            plansHref={PLANS_COMPARE_HREF}
          />
        </div>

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
            {product.options.length > 0 ? (
              <p>
                Choose any of these {optionsNoun}: {product.options.map((option) => option.label).join(", ")}. How packs are split
                (by paper, year or variant) and how that affects the price are not decided.
              </p>
            ) : null}
            {hasPastPapers(subject) ? (
              <p>
                <Link className="link-arrow" href={routes.pastPapers(found.board, qualification.slug, subject.slug)}>
                  Free past papers for {label}
                  <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </p>
            ) : null}
          </InfoSection>
          <InfoSection title="Access and delivery">
            <p>
              Not decided yet: the price and currency, the file format, how and when the pack is delivered, preview pages and
              refunds. This page shows only what is known.
            </p>
            <p>
              Study packs are sold separately and are not part of the Student Plans (
              <Link href={PLANS_COMPARE_HREF}>compare the plans</Link>). A pack you buy stays in My Library.
            </p>
            <p>Demo checkout only: the cart and demo checkout show sample amounts in a test currency, and nothing is charged.</p>
          </InfoSection>
        </section>

        <RelatedSection pool={pool} />
        <StickyBuyBar />
      </PurchaseProvider>

      <PrototypeNote>
        Prototype: this pack, its cover and its options are sample data. Prices, currency, formats, delivery and refunds are not
        decided. Recommendations follow the pack&rsquo;s syllabus and category only.
      </PrototypeNote>
    </div>
  );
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
