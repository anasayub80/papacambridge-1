"use client";

import { ProductPreview, type PreviewName } from "@/components/home/product-preview";
import { CELL_LABELS, featureRule, getFeature, type FeatureId } from "@/data/pro";
import { ArrowRight, BookOpenText, Columns2, GraduationCap, Layers, MessagesSquare, Search, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useReturnPath } from "./return-to-study";

const loadDialog = () => import("./feature-info-dialog");
const FeatureInfoDialog = dynamic(() => loadDialog().then((module) => module.FeatureInfoDialog), { ssr: false });

interface Perk {
  feature: FeatureId;
  Icon: LucideIcon;
  preview: PreviewName;
}

/** Three groups of two, each with a synthetic sample screen (never a product screenshot). */
const SETS: ReadonlyArray<{ id: string; label: string; perks: readonly Perk[] }> = [
  {
    id: "papers",
    label: "Past papers",
    perks: [
      { feature: "papers", Icon: Search, preview: "finder" },
      { feature: "split-view", Icon: Columns2, preview: "compare" },
    ],
  },
  {
    id: "tools",
    label: "Study tools",
    perks: [
      { feature: "assistant", Icon: MessagesSquare, preview: "assistant" },
      { feature: "study-tools", Icon: Layers, preview: "pro" },
    ],
  },
  {
    id: "learning",
    label: "Courses and notes",
    perks: [
      { feature: "course-previews", Icon: GraduationCap, preview: "course" },
      { feature: "resources", Icon: BookOpenText, preview: "resources" },
    ],
  },
];

/**
 * "What Pro could include": tabs over sample screens, adapted from the reference's benefit tabs.
 * Every perk shows its proposed rule in words; "What's proposed" opens the feature dialog, and a
 * perk the prototype already has links to its sample.
 */
export function BenefitExplorer() {
  const [index, setIndex] = useState(0);
  const [info, setInfo] = useState<FeatureId | null>(null);
  // The feature last shown stays in the dialog while it closes, so its content never swaps.
  const [shown, setShown] = useState<FeatureId | null>(null);
  const from = useReturnPath();
  const uid = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = SETS[index]!;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    let next: number;
    if (event.key === "ArrowRight") next = (at + 1) % SETS.length;
    else if (event.key === "ArrowLeft") next = (at - 1 + SETS.length) % SETS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SETS.length - 1;
    else return;
    event.preventDefault();
    setIndex(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="pbx">
      <div className="pbx__seg" role="tablist" aria-label="Pro benefits">
        {SETS.map((set, at) => (
          <button
            key={set.id}
            ref={(node) => {
              tabs.current[at] = node;
            }}
            type="button"
            role="tab"
            id={`${uid}-tab-${set.id}`}
            aria-selected={at === index}
            aria-controls={`${uid}-panel`}
            tabIndex={at === index ? 0 : -1}
            className="pbx__tab"
            onClick={() => setIndex(at)}
            onKeyDown={(event) => onKeyDown(event, at)}
          >
            {set.label}
          </button>
        ))}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${current.id}`} className="pbx__perks" key={current.id}>
        {current.perks.map(({ feature: id, Icon, preview }) => {
          const feature = getFeature(id);
          const rule = featureRule(id);
          if (!feature) return null;
          return (
            <article key={id} className="pbx__perk">
              <Icon className="pbx__ic" width={32} height={32} strokeWidth={1.7} aria-hidden="true" />
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
              {rule ? (
                <p className="pbx__rule">
                  <span>
                    Free: <b>{CELL_LABELS[rule.free.status]}</b>
                  </span>
                  <span>
                    Pro: <b>{CELL_LABELS[rule.pro.status]}</b>
                  </span>
                </p>
              ) : null}
              <div className="pbx__links">
                {feature.sample ? (
                  <Link className="pbx__link" href={feature.sample.href}>
                    {feature.sample.label}
                    <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="pbx__more"
                  aria-haspopup="dialog"
                  onPointerEnter={() => void loadDialog()}
                  onFocus={() => void loadDialog()}
                  onClick={() => {
                    setShown(id);
                    setInfo(id);
                  }}
                >
                  What&rsquo;s proposed<span className="sr-only"> for {feature.title}</span>
                </button>
              </div>
              <div className="pbx__tile">
                <ProductPreview name={preview} />
              </div>
            </article>
          );
        })}
      </div>

      {shown ? (
        <FeatureInfoDialog
          open={info !== null}
          onOpenChange={(open) => {
            if (!open) setInfo(null);
          }}
          feature={shown}
          from={from}
          onShowPlans={() => {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            document.getElementById("plans")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
          }}
        />
      ) : null}
    </div>
  );
}
