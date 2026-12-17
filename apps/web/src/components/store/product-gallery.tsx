"use client";

import type { OptionGroup, OptionValue } from "@/lib/commerce/configuration";
import { choiceGroups } from "@/lib/commerce/selection";
import type { ConfiguredProduct } from "@/lib/commerce/store-product";
import { ModalDialog, useRadioGroup } from "@papacambridge/ui";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { useState } from "react";
import { ProductCover, type CoverSource } from "./product-cover";
import { usePageCover } from "./purchase";

type View = "front" | "angle" | "papers";

/** The groups whose values are parts of the pack (papers, components, units), shown side by side. */
const PART_ATTRIBUTES: readonly string[] = ["paper", "component", "unit", "module"];

/** The parts drawn side by side: a view name ("Paper options") and one labelled cover per part. */
export interface GalleryParts {
  readonly name: string;
  readonly items: readonly { readonly id: string; readonly label: string }[];
}

/**
 * The configuration's parts when the pack has one; otherwise `sample` (the papers in the pack's
 * sample contents, from the product page), so a pack without published options keeps this view.
 */
function partsOf(product: ConfiguredProduct, sample: GalleryParts | undefined): GalleryParts | null {
  const config = product.configuration;
  if (!config) return sample && sample.items.length > 1 ? { name: sample.name, items: sample.items.slice(0, 6) } : null;
  const group: OptionGroup | undefined = choiceGroups(config).find((g) => PART_ATTRIBUTES.includes(g.attribute));
  const values: OptionValue[] = group?.values.filter((value) => !value.covers?.length).slice(0, 6) ?? [];
  return group && values.length > 1
    ? { name: `${group.label} options`, items: values.map((value) => ({ id: value.id, label: value.short ?? value.label })) }
    : null;
}

/**
 * The product page's gallery: the sample cover from the front, at an angle, and (for packs whose
 * configuration offers papers, components or units, or, with no configuration yet, whose sample
 * contents list more than one paper) those parts side by side. Thumbnails are a
 * radiogroup (arrows move); the stage opens a larger view with previous and next. Everything is
 * sample artwork drawn from the pack's own data; there are no preview pages yet, and the page says so.
 * Every view follows the options: a solved pack's covers take the chosen type (`usePageCover`).
 */
export function ProductGallery({ product, sampleParts }: { product: ConfiguredProduct; sampleParts?: GalleryParts }) {
  const parts = partsOf(product, sampleParts);
  const cover = usePageCover(product);
  const views: View[] = parts ? ["front", "angle", "papers"] : ["front", "angle"];
  const VIEW_NAMES: Record<View, string> = {
    front: "Front cover",
    angle: "Cover and spine",
    papers: parts?.name ?? "",
  };
  const [view, setView] = useState<View>("front");
  const [open, setOpen] = useState(false);
  const radio = useRadioGroup<View>({ values: views, value: view, onChange: setView });
  const index = views.indexOf(view);
  const step = (delta: number) => setView(views[(index + delta + views.length) % views.length]!);
  const alt = (v: View) => `${VIEW_NAMES[v]} of ${product.title}, sample artwork`;

  return (
    <div className="sgal">
      <div className="sgal__stage">
        <button type="button" className="sgal__zoom" onClick={() => setOpen(true)} aria-label={`Enlarge image: ${alt(view)}`}>
          <GalleryView product={cover} view={view} parts={parts?.items ?? []} />
          <span className="sgal__expand" aria-hidden="true">
            <Expand width={18} height={18} strokeWidth={2} />
          </span>
        </button>
      </div>
      <div role="radiogroup" aria-label="Product images" className="sgal__thumbs">
        {views.map((v) => (
          <button key={v} type="button" {...radio(v)} onClick={() => setView(v)} className="sgal__thumb" aria-label={VIEW_NAMES[v]}>
            <GalleryView product={cover} view={v} parts={parts?.items ?? []} thumb />
          </button>
        ))}
      </div>
      <p className="sample-note sgal__note">Sample cover, not final artwork. Preview pages aren&rsquo;t available yet.</p>

      <ModalDialog open={open} onOpenChange={setOpen} title={product.title} description={`${VIEW_NAMES[view]} · ${index + 1} of ${views.length} · sample artwork`}>
        <div className="sgal__big">
          <div className="sgal__big-stage" role="img" aria-label={alt(view)}>
            <GalleryView product={cover} view={view} parts={parts?.items ?? []} />
          </div>
          <div className="sgal__big-nav">
            <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Previous image">
              <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <p className="pc-tabular" aria-live="polite">
              {VIEW_NAMES[view]} · {index + 1} of {views.length}
            </p>
            <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Next image">
              <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

function GalleryView({
  product,
  view,
  parts,
  thumb = false,
}: {
  product: CoverSource;
  view: View;
  parts: GalleryParts["items"];
  thumb?: boolean;
}) {
  if (view === "angle") {
    return (
      <span className={`sgv sgv--angle${thumb ? " sgv--thumb" : ""}`} aria-hidden="true">
        <span className="sgv__book">
          <span className="sgv__spine" />
          <ProductCover product={product} />
        </span>
      </span>
    );
  }
  if (view === "papers") {
    return (
      <span className={`sgv sgv--papers${thumb ? " sgv--thumb" : ""}`} data-n={parts.length} aria-hidden="true">
        {parts.map((part) => (
          <ProductCover key={part.id} product={product} label={part.label} />
        ))}
      </span>
    );
  }
  return (
    <span className={`sgv sgv--front${thumb ? " sgv--thumb" : ""}`} aria-hidden="true">
      <ProductCover product={product} />
    </span>
  );
}
