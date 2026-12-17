import { CourseCover, courseLineCover } from "@/components/courses/course-cover";
import { lineCover, ProductCover } from "@/components/store/product-cover";
import { itemKind, type PrototypeCartItem } from "@/lib/cart-model";
import { getPackage } from "@/data/pro-sessions";

type ArtSource = Pick<PrototypeCartItem, "kind" | "code" | "subject" | "category" | "sessionPackage" | "title"> &
  Partial<Pick<PrototypeCartItem, "id" | "productId" | "boardCode" | "context" | "selection">> & {
    format?: PrototypeCartItem["format"];
  };

/**
 * The picture beside a cart, checkout, confirmation or wishlist line. A study pack shows its own
 * cover (the shared `ProductCover`) and a course its own (the shared `CourseCover`), both sized per
 * place in app/covers.css; Pro gets a plain tile, and a line too old to know its pack or course type
 * the same tile with its code or subject. Decorative: the line's title names the item.
 */
export function CartArt({ item, size = "md" }: { item: ArtSource; size?: "sm" | "md" }) {
  const kind = itemKind(item as PrototypeCartItem);
  const cover = kind === "product" ? lineCover(item) : null;
  if (cover) return <ProductCover product={cover} className={`cart-cover cart-cover--${size}`} />;
  const course = kind === "course" ? courseLineCover(item) : null;
  if (course) return <CourseCover cover={course} className={`cart-cover cart-cover--${size}`} />;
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
  return (
    <span className={`cart-art cart-art--${kind} cart-art--${size}`} aria-hidden="true">
      <span className="cart-art__code pc-tabular">{item.code ?? item.subject ?? item.title}</span>
      {item.code && item.subject ? <span className="cart-art__sub">{item.subject}</span> : null}
      <span className="cart-art__type">{item.format === "printed" ? "Printed" : kind === "course" ? "Course" : "Product"}</span>
    </span>
  );
}
