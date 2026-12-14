import { ThemeArt, type ArtName } from "@/components/home/theme-art";
import { lineCover, ProductCover } from "@/components/store/product-cover";
import { itemKind, type PrototypeCartItem } from "@/lib/cart-model";
import { getPackage } from "@/data/pro-sessions";

const STRIPS: Readonly<Record<string, ArtName>> = {
  math: "courseMaths",
  physics: "coursePhysics",
  biology: "courseBiology",
};

type ArtSource = Pick<PrototypeCartItem, "kind" | "code" | "subject" | "art" | "category" | "sessionPackage" | "title"> &
  Partial<Pick<PrototypeCartItem, "id" | "productId" | "boardCode" | "context">> & {
    format?: PrototypeCartItem["format"];
  };

/**
 * The picture beside a cart, checkout, confirmation or wishlist line. A study pack shows its own
 * cover (the shared `ProductCover`, sized per place in app/covers.css); a course gets a 16:9 tile
 * with its code, subject and strip art, Pro a plain tile, and a pack line too old to know its type
 * the same tile. Decorative: the line's title names the item.
 */
export function CartArt({ item, size = "md" }: { item: ArtSource; size?: "sm" | "md" }) {
  const kind = itemKind(item as PrototypeCartItem);
  const cover = kind === "product" ? lineCover(item) : null;
  if (cover) return <ProductCover product={cover} className={`cart-cover cart-cover--${size}`} />;
  if (kind === "pro") {
    // The session's short name ("June 2027"); nothing for a line saved with a duration.
    const label = getPackage(item.sessionPackage)?.shortName ?? null;
    return (
      <span className={`cart-art cart-art--pro cart-art--${size}`} aria-hidden="true">
        <span className="cart-art__pro">Pro</span>
        {label ? <span className="cart-art__sub">{label}</span> : null}
      </span>
    );
  }
  const strip = item.art ? STRIPS[item.art] : undefined;
  return (
    <span className={`cart-art cart-art--${kind} cart-art--${size}`} aria-hidden="true">
      <span className="cart-art__code pc-tabular">{item.code ?? item.subject ?? item.title}</span>
      {item.code && item.subject ? <span className="cart-art__sub">{item.subject}</span> : null}
      {kind === "course" && strip ? (
        <span className="cart-art__strip">
          <ThemeArt name={strip} />
        </span>
      ) : (
        <span className="cart-art__type">{item.format === "printed" ? "Printed" : kind === "course" ? "Course" : "Product"}</span>
      )}
    </span>
  );
}
