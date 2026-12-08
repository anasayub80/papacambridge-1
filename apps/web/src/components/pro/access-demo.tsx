"use client";

import {
  ACCESS_STATE_LABELS,
  describeAccess,
  formatDay,
  SAMPLE_ACCESS,
  SAMPLE_TODAY,
  type AccessStateId,
  type FeatureId,
} from "@/data/pro";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Columns2, FileText, Layers, Lock, MessagesSquare, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AccessLine, AccessStatus } from "./access-status";

const loadExtend = () => import("./extend-dialog");
const loadInfo = () => import("./feature-info-dialog");
const ExtendDialog = dynamic(() => loadExtend().then((module) => module.ExtendDialog), { ssr: false });
const FeatureInfoDialog = dynamic(() => loadInfo().then((module) => module.FeatureInfoDialog), { ssr: false });

const STATES: readonly AccessStateId[] = ["free", "active", "expiring", "expired"];
const isState = (value: unknown): value is AccessStateId => STATES.includes(value as AccessStateId);
const noopSubscribe = () => () => {};
const SAMPLE_PAPER = routes.paper("caie", "igcse", "mathematics-0580", "2025-mj-42");

interface Tool {
  label: string;
  sub: string;
  Icon: LucideIcon;
  /** Open to everyone in the prototype: a plain link. */
  href?: string;
  /** Proposed for Pro: shows the lock for free and ended passes, and explains itself. */
  feature?: FeatureId;
  /** Where a proposed tool's sample lives, for an active pass. */
  sample?: string;
}

const TOOLS: readonly Tool[] = [
  { label: "Past papers and the reader", sub: "Open to everyone in this prototype", Icon: FileText, href: SAMPLE_PAPER },
  { label: "Split view", sub: "Open to everyone in this prototype", Icon: Columns2, href: routes.paper("caie", "igcse", "mathematics-0580", "2025-mj-42", { view: "split" }) },
  { label: "Study assistant", sub: "Proposed for Pro · prototype in the reader", Icon: MessagesSquare, feature: "assistant", sample: SAMPLE_PAPER },
  { label: "Flashcards and practice", sub: "Proposed for Pro · not built", Icon: Layers, feature: "study-tools" },
];

/**
 * Pro access states side by side with what they change on screen: Free, active, ending soon and
 * ended, the compact status line, the extension prototype and how proposed Pro tools would look.
 * All sample data from a fixed "today"; nothing here grants, checks or blocks access.
 */
export function AccessDemo() {
  const fromUrl = useSyncExternalStore(
    noopSubscribe,
    () => {
      const value = new URLSearchParams(window.location.search).get("state");
      return isState(value) ? value : null;
    },
    () => null,
  );
  const [picked, setPicked] = useState<AccessStateId | null>(null);
  const stateId = picked ?? fromUrl ?? "active";
  const access = SAMPLE_ACCESS[stateId];
  const hasPro = describeAccess(access).state === "active" || describeAccess(access).state === "expiring";
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendShown, setExtendShown] = useState(false);
  const [info, setInfo] = useState<FeatureId | null>(null);
  const [infoShown, setInfoShown] = useState<FeatureId | null>(null);

  const choose = (next: AccessStateId) => {
    setPicked(next);
    setExtendOpen(false);
    replaceSearchParams({ state: next === "active" ? null : next });
  };
  const radio = useRadioGroup({ values: STATES, value: stateId, onChange: choose });

  return (
    <div className="pacc">
      <div>
        <div role="radiogroup" aria-label="Sample access state" className="pacc__switch">
          {STATES.map((id) => (
            <button key={id} type="button" className="pacc__opt" {...radio(id)} onClick={() => choose(id)}>
              {ACCESS_STATE_LABELS[id]}
            </button>
          ))}
        </div>
        <p className="pacc__today">
          Sample dates, counted from a fixed &ldquo;today&rdquo; of <b>{formatDay(SAMPLE_TODAY)}</b>.
        </p>

        <AccessStatus
          key={stateId}
          access={access}
          onExtend={() => {
            void loadExtend();
            setExtendShown(true);
            setExtendOpen(true);
          }}
        />
        <AccessLine access={access} />
      </div>

      <aside className="atools" aria-labelledby="atools-title">
        <h2 id="atools-title">Study tools with this pass</h2>
        <p>How proposed Pro tools could look. Display only: nothing is locked or unlocked here.</p>
        <ul>
          {TOOLS.map((tool) => {
            const locked = Boolean(tool.feature) && !hasPro;
            const content = (
              <>
                <tool.Icon width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <span className="atool__label">
                  {tool.label}
                  <small>{tool.sub}</small>
                </span>
                <span className="atool__end">
                  {locked ? (
                    <>
                      <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
                      Pro
                    </>
                  ) : (
                    <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  )}
                </span>
              </>
            );
            const href = tool.href ?? (!locked ? tool.sample : undefined);
            return (
              <li key={tool.label}>
                {href ? (
                  <Link href={href} className="atool">
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="atool"
                    aria-haspopup="dialog"
                    aria-label={`${tool.label}${locked ? ", proposed for Pro" : ""}: about this tool`}
                    onPointerEnter={() => void loadInfo()}
                    onClick={() => {
                      setInfoShown(tool.feature!);
                      setInfo(tool.feature!);
                    }}
                  >
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </aside>

      {extendShown && access ? (
        <ExtendDialog
          key={stateId}
          open={extendOpen}
          onOpenChange={setExtendOpen}
          access={access}
          mode={describeAccess(access).state === "expired" ? "again" : "extend"}
        />
      ) : null}
      {infoShown ? (
        <FeatureInfoDialog
          open={info !== null}
          onOpenChange={(open) => {
            if (!open) setInfo(null);
          }}
          feature={infoShown}
          closeLabel="Back to access states"
        />
      ) : null}
    </div>
  );
}
