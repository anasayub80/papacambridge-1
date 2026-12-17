import { PACK_ICONS } from "@/components/products/pack-icons";
import { SOLVED_TYPE_TITLES, solvedTypeOf, type SolvedType } from "@/lib/commerce/solved-type";
import { BRAND_MANIFEST } from "@papacambridge/theme";

/** What a cover prints: a catalog pack (`StoreProduct`) has all of it; so do cart lines and saved packs. */
export interface CoverSource {
  /** The pack type ("topical-papers"): the cover colour and the category icon. */
  readonly type: string;
  readonly typeTitle: string;
  readonly boardCode: string;
  readonly qualification: { readonly name: string };
  readonly subject: { readonly name: string; readonly code?: string };
  /**
   * A Solved Past Papers pack's type, when it is known (the type chosen on its page, a cart line's or a
   * purchase's): the cover takes that type's colour and name. Absent: the Solved Past Papers cover.
   */
  readonly solvedType?: SolvedType | null;
}

const COVER_TYPES = Object.keys(PACK_ICONS);

/**
 * The cover of a cart line or a saved pack, from what the line keeps: its product's slug ends with
 * the pack type and its context starts with the level ("IGCSE · Mathematics 0580"); a solved line's
 * chosen options name its type (a wishlist entry keeps none, so it has the Solved Past Papers cover).
 * Null when any of it is missing (a course, Pro, or an unknown line), so the line keeps its plain tile.
 */
export function lineCover(line: {
  readonly id?: string;
  readonly productId?: string;
  readonly category: string;
  readonly boardCode?: string;
  readonly context?: string;
  readonly subject?: string;
  readonly code?: string;
  readonly selection?: Readonly<Record<string, readonly string[]>>;
}): CoverSource | null {
  const slug = line.productId ?? line.id?.split("~")[0] ?? "";
  const type = COVER_TYPES.find((id) => slug.endsWith(`-${id}`));
  const level = line.context?.split(" · ")[0];
  if (!type || !level || !line.subject || !line.boardCode) return null;
  const solvedType = solvedTypeOf(type, line.selection);
  return {
    type,
    typeTitle: line.category,
    boardCode: line.boardCode,
    qualification: { name: level },
    subject: { name: line.subject, ...(line.code ? { code: line.code } : {}) },
    ...(solvedType ? { solvedType } : {}),
  };
}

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
 * words too, so colour is never the only difference. A solved pack whose type is known takes the
 * type's colour and prints its name ("Topical Solved Past Papers"; owner brief, 17 Dec 2026); nothing
 * else on the cover changes. No board logos, endorsements or contents.
 *
 * Decorative (`aria-hidden`): the card or page names the product, and pages that need an image
 * description give it on their own element. `label` replaces the category line (the gallery's
 * "Paper 2" covers).
 *
 * Shown full size against the page (owner, 12 Dec 2026): no stage, box or border around it. Its
 * styles and every place's size are in `app/covers.css`, loaded on every page; the type scales with
 * the cover's width, so it stays sharp and readable however large it is drawn.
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
  const solved = product.type === "solved-papers" && product.solvedType ? product.solvedType : null;
  const notes = product.type === "notes-and-books";
  const logo = notes ? BRAND_MANIFEST.wordmark : BRAND_MANIFEST.wordmarkDark;
  const name = product.subject.name;
  const long = name.length > 30 ? "xl" : name.length > 18 ? "l" : undefined;
  return (
    <span className={`pcov pcov--${product.type}${solved ? ` pcov--solved-${solved}` : ""} ${className}`} aria-hidden="true">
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
          <span>{label ?? (solved ? SOLVED_TYPE_TITLES[solved] : product.typeTitle)}</span>
        </span>
      </span>
    </span>
  );
}
