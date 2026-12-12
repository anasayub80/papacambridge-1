"use client";

import type { StoreProduct } from "@/lib/commerce/store-product";
import { useId, type Ref } from "react";

/**
 * A pack's paper options as tiles with real checkboxes (the buy box and the pairing rows share it).
 * Nothing is pre-selected; "Select all" and "Clear" are shortcuts. The count says what is chosen in
 * words, and a missing choice is an error tied to the group, never colour alone.
 */
export function OptionPicker({
  product,
  chosen,
  onChange,
  error,
  id,
  legend,
  compact = false,
  firstRef,
}: {
  product: StoreProduct;
  chosen: readonly string[];
  onChange: (next: string[]) => void;
  /** Shown under the tiles and tied to the group. */
  error?: string | null;
  id?: string;
  legend: string;
  compact?: boolean;
  firstRef?: Ref<HTMLInputElement>;
}) {
  const auto = useId();
  const countId = `${auto}-count`;
  const errorId = `${auto}-error`;
  const noun = product.optionsLabel.toLowerCase();
  const all = product.options.length;
  const picked = product.options.filter((option) => chosen.includes(option.value)).length;
  return (
    <fieldset
      className={`sopts${compact ? " sopts--compact" : ""}`}
      id={id}
      aria-describedby={[countId, error ? errorId : null].filter(Boolean).join(" ")}
      aria-invalid={error ? true : undefined}
    >
      <legend className="sopts__legend">{legend}</legend>
      <div className="sopts__list">
        {product.options.map((option, index) => {
          const checked = chosen.includes(option.value);
          return (
            <label key={option.value} className="sopt">
              <input
                ref={index === 0 ? firstRef : undefined}
                type="checkbox"
                checked={checked}
                onChange={() =>
                  onChange(
                    product.options
                      .map((o) => o.value)
                      .filter((value) => (value === option.value ? !checked : chosen.includes(value))),
                  )
                }
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      <div className="sopts__foot">
        <p id={countId} className="sopts__count pc-tabular">
          {picked === 0 ? `No ${noun} chosen yet` : `${picked} of ${all} ${noun} chosen`}
        </p>
        <button
          type="button"
          className="sopts__all"
          onClick={() => onChange(picked === all ? [] : product.options.map((option) => option.value))}
        >
          {picked === all ? "Clear" : `Select all ${all}`}
          <span className="sr-only"> {noun}</span>
        </button>
      </div>
      {error ? (
        <p id={errorId} className="sopts__err" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
