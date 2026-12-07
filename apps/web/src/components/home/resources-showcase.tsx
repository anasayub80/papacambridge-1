"use client";

import { useBoard } from "@/context/board-provider";
import {
  EDUCATIONAL_RESOURCES,
  EXISTING_PRODUCT_CATEGORIES,
} from "@/data/synthetic-catalog";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileCheck2,
  FileText,
} from "lucide-react";
import Link from "next/link";

const RESOURCE_ICONS = [FileText, FileCheck2, BookOpen, Calendar] as const;

export function ResourcesShowcaseSection() {
  const { board, boardSlug } = useBoard();

  return (
    <section id="resources" aria-labelledby="resources-heading" className="bg-bg">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12 lg:py-16">
        {/* Section Heading */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="resources-heading"
              className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-text"
            >
              Study resources for {board.code}
            </h2>
            <p className="mt-1 text-[15px] text-text-secondary">
              Past-paper archives alongside structured revision and practice packs.
            </p>
          </div>
          <Link
            href={`/preview/boards/${boardSlug}/resources`}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text hover:text-accent-text transition-colors self-start sm:self-auto"
          >
            <span>All {board.code} resources</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Top Tier: 4 Core Free Study Library Pillars */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-[var(--radius-md)] border border-border bg-border">
          {EDUCATIONAL_RESOURCES.map((item, idx) => {
            const Icon = RESOURCE_ICONS[idx] ?? FileText;
            return (
              <Link
                key={item.id}
                href={item.href.replace("/preview/", `/preview/boards/${boardSlug}/`)}
                className="group flex flex-col justify-between bg-surface p-5 hover:bg-hover/60 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className="h-5 w-5 text-accent-text"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <ArrowRight
                    className="h-4 w-4 text-muted group-hover:text-text group-hover:translate-x-0.5 transition-all"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-4">
                  <h3 className="text-[15px] font-semibold text-text">{item.title}</h3>
                  <p className="mt-1 text-[13px] leading-snug text-muted">{item.scope}</p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Second Tier: Concise Study & Exam Packs Grid */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">
              Exam Preparation Packs
            </h3>
            <Link
              href="/preview/products"
              className="text-[13px] font-medium text-muted hover:text-text transition-colors"
            >
              Browse catalog →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 gap-px overflow-hidden rounded-[var(--radius-md)] border border-border bg-border">
            {EXISTING_PRODUCT_CATEGORIES.map((product) => (
              <Link
                key={product.id}
                href={product.href}
                className="group flex items-start justify-between gap-3 bg-surface px-4 py-4 hover:bg-hover/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold leading-snug text-text group-hover:text-accent-text transition-colors">
                    {product.title}
                    <span className="ml-1.5 text-[12px] font-normal text-muted">
                      · {product.formatNote}
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-text-secondary">
                    {product.description}
                  </p>
                </div>
                <ArrowRight
                  className="mt-1 h-4 w-4 shrink-0 text-muted opacity-60 group-hover:opacity-100 group-hover:text-accent-text group-hover:translate-x-0.5 transition-all"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
