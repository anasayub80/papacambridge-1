import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { AddToCart } from "@/components/products/add-to-cart";
import { getBoardTerms } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { proHref } from "@/lib/pro-links";
import { getProduct, getProductType, relatedProducts } from "@/data/products";
import { routes } from "@/lib/routes";
import { subjectLabel } from "@/lib/subject-page";
import { Check, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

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
 * Product page: what the pack is, a sample preview, the facts that are still open (price, format,
 * delivery, Pro) shown as such, sample options and add-to-cart, then other packs for the subject.
 */
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const type = getProductType(product.type);
  const terms = getBoardTerms(product.board);
  const { subject, qualification } = product;
  const related = relatedProducts(product);
  const facts: ReadonlyArray<{ label: string; value: ReactNode }> = [
    { label: "Price", value: "Not set" },
    { label: "Format", value: "To be confirmed" },
    { label: "Delivery", value: "Not decided" },
    {
      label: "With Pro",
      // Owner direction: study packs (topical packs included) are sold separately, not part of Pro.
      // Links to the comparison, which says the same; Back returns to this pack.
      value: (
        <Link href={proHref(routes.product(product.slug), "compare")} aria-label="Not included: see how Free and Pro compare">
          Not included
        </Link>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Study packs", href: routes.products() },
          { label: type.title, href: routes.products({ type: product.type }) },
          { label: product.title },
        ]}
        title={product.title}
      >
        <p className="ph__meta">
          <span className="tag tag--navy">{type.title}</span>
          <span className="tag tag--amber">Sample product</span>
          <Link className="pdp__subject" href={routes.subject(product.board, qualification.slug, subject.slug)}>
            {product.boardCode} {qualification.name} · {subjectLabel(subject)}
          </Link>
        </p>
      </PageIntro>

      <div className="pdp">
        <figure className="pdp__media">
          <div className="pdp__cover" aria-hidden="true">
            <span className="pdp__cover-top">
              <span>
                {product.boardCode} {qualification.name}
              </span>
              <span className="tag tag--amber">Sample</span>
            </span>
            {subject.code ? <span className="pdp__cover-code pc-tabular">{subject.code}</span> : null}
            <span className="pdp__cover-subject">{subject.name}</span>
            <span className="pdp__cover-type">{type.title}</span>
          </div>
          <figcaption className="sample-note">
            Sample cover. Preview pages are not available in this prototype.
          </figcaption>
        </figure>

        <div className="pdp__info">
          <p className="pdp__lede">{type.description}</p>
          <dl className="facts pdp__facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <AddToCart
            slug={product.slug}
            title={product.title}
            board={product.board}
            boardCode={product.boardCode}
            category={type.title}
            context={`${qualification.name} · ${subjectLabel(subject)}`}
            {...(subject.code ? { code: subject.code } : {})}
            subject={subject.name}
            options={product.paperOptions}
            optionsLabel={`${product.componentTerm ?? "Paper"}s`}
          />
        </div>
      </div>

      <section className="pg__block" aria-labelledby="inside-heading">
        <h2 id="inside-heading" className="pg-h2">
          What&rsquo;s inside
        </h2>
        <ul className="checks">
          {product.contents.map((line) => (
            <li key={line}>
              <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <p className="sample-note pdp__inside-note">
          Sample description. The real contents depend on the {terms.syllabusTerm.toLowerCase()}, the papers and the
          rights PapaCambridge holds.
        </p>
        {hasPastPapers(subject) ? (
          <p className="ph__meta">
            <Link className="link-arrow" href={routes.pastPapers(product.board, qualification.slug, subject.slug)}>
              Free past papers for {subjectLabel(subject)}
              <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </p>
        ) : null}
      </section>

      {related.length > 0 ? (
        <section className="pg__block" aria-labelledby="related-heading">
          <h2 id="related-heading" className="pg-h2">
            Other packs for {subjectLabel(subject)}
          </h2>
          <ul className="cards cards--3">
            {related.map((other) => (
              <li key={other.slug}>
                <Link href={routes.product(other.slug)} className="card-link card-link--compact">
                  <span className="min-w-0 flex-1">
                    <span className="card-link__title block">{getProductType(other.type).title}</span>
                    <span className="card-link__sub">Price not set</span>
                  </span>
                  <ChevronRight className="card-link__go shrink-0" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PrototypeNote>
        Prototype: this pack is sample data. Prices, currency, formats, delivery, refunds and whether Pro includes
        packs are not decided. The cart and demo checkout show sample amounts only.
      </PrototypeNote>
    </PageContainer>
  );
}
