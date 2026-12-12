import { PACK_ICONS } from "@/components/products/pack-icons";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import type { StoreProduct } from "@/lib/commerce/store-product";

export type CoverSource = Pick<StoreProduct, "type" | "typeTitle" | "boardCode" | "qualification" | "subject">;

/** The brand's pixel motif (Design Assets pack, `illustrations/brand-pixel-motif.svg`), drawn in the cover's ink. */
function PixelMotif() {
  return (
    <svg className="pcov__motif" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <rect x="28" y="22" width="38" height="38" rx="5" opacity=".95" />
      <rect x="76" y="62" width="29" height="29" rx="4" opacity=".55" />
      <rect x="132" y="43" width="35" height="35" rx="5" opacity=".75" />
      <rect x="175" y="86" width="43" height="43" rx="5" opacity=".35" />
      <rect x="102" y="120" width="37" height="37" rx="5" opacity=".6" />
      <rect x="151" y="169" width="34" height="34" rx="5" opacity=".25" />
      <rect x="65" y="178" width="25" height="25" rx="4" opacity=".45" />
    </svg>
  );
}

/**
 * A sample study-pack cover (storefront redesign, 12 Dec 2026), composed in HTML so it is sharp at
 * every size, costs no image request beyond the logo, and needs no artwork the business doesn't
 * have. One design for every pack, like a series of revision books: the official logo, board and
 * level, the subject, its syllabus code in a box, and the category with its icon along the foot;
 * each category has its own cover colour (tokens `--cover-*`), and the label and icon say it in
 * words too, so colour is never the only difference. No board logos, endorsements or contents.
 *
 * Decorative (`aria-hidden`): the card or page names the product, and pages that need an image
 * description give it on their own element. `label` replaces the category line (the gallery's
 * "Paper 2" covers).
 */
export function ProductCover({
  product,
  label,
  className = "",
}: {
  product: CoverSource;
  label?: string;
  className?: string;
}) {
  const Icon = PACK_ICONS[product.type];
  const notes = product.type === "notes-and-books";
  const logo = notes ? BRAND_MANIFEST.wordmark : BRAND_MANIFEST.wordmarkDark;
  const name = product.subject.name;
  const long = name.length > 30 ? "xl" : name.length > 18 ? "l" : undefined;
  return (
    <span className={`pcov pcov--${product.type} ${className}`} aria-hidden="true">
      <span className="pcov__face">
        <span className="pcov__top">
          {/* A plain img: the 8 KB wordmark is shared by every cover and cached after the first. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pcov__logo" src={logo.src} alt="" width={logo.width} height={logo.height} loading="lazy" decoding="async" />
          <PixelMotif />
        </span>
        <span className="pcov__level">{product.boardCode}</span>
        <span className="pcov__subject" data-long={long}>
          {name}
        </span>
        <span className="pcov__code">
          {product.subject.code ? <span className="pc-tabular">{product.subject.code}</span> : null}
          <span>{product.qualification.name}</span>
        </span>
        <span className="pcov__foot">
          {Icon ? <Icon width={16} height={16} strokeWidth={2} /> : null}
          <span>{label ?? product.typeTitle}</span>
        </span>
      </span>
    </span>
  );
}
