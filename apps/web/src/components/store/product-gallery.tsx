"use client";

import type { StoreProduct } from "@/lib/commerce/store-product";
import { ModalDialog, useRadioGroup } from "@papacambridge/ui";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { useState } from "react";
import { ProductCover } from "./product-cover";

type View = "front" | "angle" | "papers";

const VIEW_NAMES: Record<View, string> = { front: "Front cover", angle: "Cover and spine", papers: "Choose your papers" };

/**
 * The product page's gallery: the sample cover from the front, at an angle, and (for packs with
 * options) the papers on offer side by side. Thumbnails are a radiogroup (arrows move); the stage
 * opens a larger view with previous and next. Everything is sample artwork drawn from the pack's
 * own data; there are no preview pages yet, and the page says so.
 */
export function ProductGallery({ product }: { product: StoreProduct }) {
  const views: View[] = product.options.length > 0 ? ["front", "angle", "papers"] : ["front", "angle"];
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
          <GalleryView product={product} view={view} />
          <span className="sgal__expand" aria-hidden="true">
            <Expand width={18} height={18} strokeWidth={2} />
          </span>
        </button>
        <span className="sgal__tag">Sample artwork</span>
      </div>
      <div role="radiogroup" aria-label="Product images" className="sgal__thumbs">
        {views.map((v) => (
          <button key={v} type="button" {...radio(v)} onClick={() => setView(v)} className="sgal__thumb" aria-label={VIEW_NAMES[v]}>
            <GalleryView product={product} view={v} thumb />
          </button>
        ))}
      </div>
      <p className="sample-note sgal__note">Sample cover, not final artwork. Preview pages aren&rsquo;t available yet.</p>

      <ModalDialog open={open} onOpenChange={setOpen} title={product.title} description={`${VIEW_NAMES[view]} · ${index + 1} of ${views.length} · sample artwork`}>
        <div className="sgal__big">
          <div className="sgal__big-stage" role="img" aria-label={alt(view)}>
            <GalleryView product={product} view={view} />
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

function GalleryView({ product, view, thumb = false }: { product: StoreProduct; view: View; thumb?: boolean }) {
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
    const shown = product.options.slice(0, 6);
    return (
      <span className={`sgv sgv--papers${thumb ? " sgv--thumb" : ""}`} data-n={shown.length} aria-hidden="true">
        {shown.map((option) => (
          <ProductCover key={option.value} product={product} label={option.label} />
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
