"use client";

import { Badge, buttonClasses } from "@papacambridge/ui";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { CONCEPT_ART, ConceptImage, PixelMotif } from "./concept-art";

// Only confirmed Pro rules (docs/PRODUCT.md §2). Tools, boards, durations and price are undecided.
const PRO_BENEFITS = [
  "One-time payment for a fixed access period",
  "Expiry date always visible — nothing renews automatically",
  "Extend or buy again manually, only when you choose",
] as const;

/** Pro band (concept 01): copy on the left, prototype laptop concept art on the right. */
export function ProSection() {
  return (
    <section id="pro" aria-labelledby="pro-heading" className="bg-bg">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-8 rounded-[var(--radius-lg)] border border-border bg-raised p-6 sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="secondary">PapaCambridge Pro</Badge>
              <Badge tone="green">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>No auto-renewal</span>
              </Badge>
            </div>

            <h2
              id="pro-heading"
              className="mt-3.5 text-[24px] sm:text-[30px] font-semibold tracking-[-0.025em] leading-[1.15] text-text"
            >
              Faster paper practice. Zero surprise renewals.
            </h2>

            <p className="mt-2.5 text-[15px] leading-relaxed text-text-secondary">
              A one-time pass, not a subscription. Which study tools and boards Pro covers is
              still being decided — the workspace shown is a design preview.
            </p>

            <ul className="mt-5 space-y-2.5">
              {PRO_BENEFITS.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-[14px] text-text-secondary"
                >
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-green-text"
                    strokeWidth={2.3}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <Link
                href="/preview/pro"
                className={buttonClasses({ variant: "accent", size: "lg" })}
              >
                <span>Explore PapaCambridge Pro</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Concept art (prototype only): shown at or below its native 389px width */}
          <div aria-hidden="true" className="flex justify-center lg:col-span-6 lg:justify-end">
            <div className="relative w-full max-w-[389px] pl-7 pt-7 sm:pl-9 sm:pt-9">
              <PixelMotif className="absolute left-0 top-0 h-12 w-12 sm:h-14 sm:w-14" />
              <ConceptImage
                asset={CONCEPT_ART.proLaptop}
                className="pc-concept-art h-auto w-full rounded-[var(--radius-md)]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
