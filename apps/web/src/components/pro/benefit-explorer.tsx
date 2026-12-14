"use client";

import { ProductPreview, type PreviewName } from "@/components/home/product-preview";
import { benefitPhase, getBenefit, type FeatureKey, type ProBenefitId } from "@/data/learner-access";
import { CELL_LABELS, featureRule, FREE_DETAILS, infoContent, type InfoTarget } from "@/data/pro";
import {
  ArrowRight,
  BookOpenText,
  CirclePlay,
  Columns2,
  ListChecks,
  MessagesSquare,
  NotebookText,
  Search,
  SquareCheckBig,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useReturnPath } from "./return-to-study";

const loadDialog = () => import("./feature-info-dialog");
const FeatureInfoDialog = dynamic(() => loadDialog().then((module) => module.FeatureInfoDialog), { ssr: false });

interface Side {
  readonly Icon: LucideIcon;
  readonly preview: PreviewName;
}

/**
 * One tab per core Pro benefit, each beside the free feature it sits next to, so it is clear what
 * Pro adds and what stays free. Every screen is a synthetic sample (never a product screenshot).
 */

const SETS: ReadonlyArray<{
  id: ProBenefitId;
  label: string;
  pro: Side;
  free: Side & { readonly feature: FeatureKey };
}> = [
    {
      id: "solving-videos",
      label: "Solving videos",
      pro: { Icon: CirclePlay, preview: "course" },
      free: { feature: "past-papers", Icon: Columns2, preview: "compare" },
    },
    {
      id: "notes-and-crash-courses",
      label: "Notes and crash courses",
      pro: { Icon: NotebookText, preview: "pro" },
      free: { feature: "revision-notes", Icon: BookOpenText, preview: "resources" },
    },
    {
      id: "ai-study-tools",
      label: "AI study tools",
      pro: { Icon: MessagesSquare, preview: "assistant" },
      free: { feature: "mcq-solver", Icon: SquareCheckBig, preview: "mcq" },
    },
    {
      id: "topical-questions",
      label: "Topical questions",
      pro: { Icon: ListChecks, preview: "questions" },
      free: { feature: "topical-papers", Icon: Search, preview: "finder" },
    },
  ];

function Perk({
  kind,
  Icon,
  title,
  body,
  free,
  pro,
  phase,
  sample,
  preview,
  onMore,
}: {
  kind: "pro" | "free";
  Icon: LucideIcon;
  title: string;
  body: string;
  free: string;
  pro: string;
  phase: string | null;
  sample?: { href: string; label: string };
  preview: PreviewName;
  onMore: () => void;
}) {
  return (
    <article className="pbx__perk" data-kind={kind}>
      <p className="pbx__kind">
        <Icon className="pbx__ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
        <span className={`tag ${kind === "pro" ? "tag--navy" : "tag--green"}`}>{kind === "pro" ? "Pro benefit" : "Stays free"}</span>
        {phase ? <span className="tag tag--amber">Planned · {phase}</span> : null}
      </p>
      <h3>{title}</h3>
      <p>{body}</p>
      <p className="pbx__rule">
        <span>
          Free: <b>{free}</b>
        </span>
        <span>
          Pro: <b>{pro}</b>
        </span>
      </p>
      <div className="pbx__links">
        {sample ? (
          <Link className="pbx__link" href={sample.href}>
            {sample.label}
            <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        ) : null}
        <button
          type="button"
          className="pbx__more"
          aria-haspopup="dialog"
          onPointerEnter={() => void loadDialog()}
          onFocus={() => void loadDialog()}
          onClick={onMore}
        >
          {kind === "pro" ? "What it includes" : "What stays free"}
          <span className="sr-only">: {title}</span>
        </button>
      </div>
      <div className="pbx__tile">
        <ProductPreview name={preview} />
      </div>
    </article>
  );
}

/**
 * "What Pro includes": the four core benefits as tabs over sample screens, adapted from the
 * reference's benefit tabs. Each states its rule in words and its planned phase; "What it
 * includes" opens the information dialog with the same rule as the comparison table.
 */
export function BenefitExplorer() {
  const [index, setIndex] = useState(0);
  const [info, setInfo] = useState<InfoTarget | null>(null);
  // The target last shown stays in the dialog while it closes, so its content never swaps.
  const [shown, setShown] = useState<InfoTarget | null>(null);
  const from = useReturnPath();
  const uid = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = SETS[index]!;
  const benefit = getBenefit(current.id);
  const benefitInfo = infoContent({ benefit: current.id });
  const freeDetail = FREE_DETAILS[current.free.feature];
  const freeRule = featureRule(current.free.feature);
  const freeBuilt = freeRule && freeRule.free.status === "available";

  const open = (target: InfoTarget) => {
    setShown(target);
    setInfo(target);
  };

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
        <Perk
          kind="pro"
          Icon={current.pro.Icon}
          title={benefit.title}
          body={benefit.summary}
          free={CELL_LABELS.excluded}
          pro={CELL_LABELS.included}
          phase={benefitPhase(benefit)}
          sample={benefitInfo?.sample}
          preview={current.pro.preview}
          onMore={() => open({ benefit: current.id })}
        />
        {freeDetail && freeRule ? (
          <Perk
            kind="free"
            Icon={current.free.Icon}
            title={freeDetail.title}
            body={freeDetail.body}
            free={CELL_LABELS[freeRule.free.status]}
            pro={CELL_LABELS[freeRule.pro.status]}
            phase={freeBuilt ? null : (freeRule.free.note?.replace(/^Planned · /, "") ?? null)}
            sample={freeDetail.sample}
            preview={current.free.preview}
            onMore={() => open({ feature: current.free.feature })}
          />
        ) : null}
      </div>

      {shown ? (
        <FeatureInfoDialog
          open={info !== null}
          onOpenChange={(next) => {
            if (!next) setInfo(null);
          }}
          target={shown}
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
