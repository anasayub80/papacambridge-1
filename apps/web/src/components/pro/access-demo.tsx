"use client";

import { benefitPhase, PRO_BENEFITS } from "@/data/learner-access";
import { proHref, type InfoTarget } from "@/data/pro";
import {
  ACCESS_STATE_LABELS,
  describeAccess,
  hasProAccess,
  SAMPLE_PASSES,
  SAMPLE_TODAY,
  type AccessStateId,
} from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { useRadioGroup } from "@papacambridge/ui";
import {
  ArrowRight,
  CircleCheck,
  CirclePlay,
  FileText,
  ListChecks,
  Lock,
  MessagesSquare,
  NotebookText,
  Search,
  SquareCheckBig,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AccessLine, AccessStatus } from "./access-status";

const loadSession = () => import("./session-dialog");
const loadInfo = () => import("./feature-info-dialog");
const SessionDialog = dynamic(() => loadSession().then((module) => module.SessionDialog), { ssr: false });
const FeatureInfoDialog = dynamic(() => loadInfo().then((module) => module.FeatureInfoDialog), { ssr: false });

const STATES: readonly AccessStateId[] = ["free", "active", "expiring", "expired"];
const isState = (value: unknown): value is AccessStateId => STATES.includes(value as AccessStateId);
const noopSubscribe = () => () => {};
const SAMPLE_PAPER = routes.paper("caie", "igcse", "mathematics-0580", "2025-mj-42");

const BENEFIT_ICONS: Readonly<Record<string, LucideIcon>> = {
  "solving-videos": CirclePlay,
  "notes-and-crash-courses": NotebookText,
  "ai-study-tools": MessagesSquare,
  "topical-questions": ListChecks,
};

interface FreeTool {
  label: string;
  sub: string;
  Icon: LucideIcon;
  href?: string;
  info?: InfoTarget;
}

const FREE_TOOLS: readonly FreeTool[] = [
  { label: "Past papers and the reader", sub: "Free for everyone", Icon: FileText, href: SAMPLE_PAPER },
  { label: "Topical past papers", sub: "Free for everyone", Icon: Search, href: routes.topical("caie", "igcse", "mathematics-0580") },
  { label: "MCQ solver", sub: "Free for everyone · planned · 1B.3", Icon: SquareCheckBig, info: { feature: "mcq-solver" } },
];

/**
 * Pro access states side by side with what they change on screen: Free, active, ending soon and
 * expired (back on Free), the compact status line, choosing another session, sessions that are no
 * longer on sale, and how the four Pro benefits are labelled. All sample data from a fixed
 * "today"; nothing here grants, checks or blocks access.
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
  const access = SAMPLE_PASSES[stateId];
  const running = hasProAccess(describeAccess(access).state);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [sessionShown, setSessionShown] = useState(false);
  const [info, setInfo] = useState<InfoTarget | null>(null);
  const [infoShown, setInfoShown] = useState<InfoTarget | null>(null);

  const choose = (next: AccessStateId) => {
    setPicked(next);
    setSessionOpen(false);
    replaceSearchParams({ state: next === "active" ? null : next });
  };
  const radio = useRadioGroup({ values: STATES, value: stateId, onChange: choose });
  const openInfo = (target: InfoTarget) => {
    setInfoShown(target);
    setInfo(target);
  };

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
          Sample passes, counted from a fixed &ldquo;today&rdquo; of <b>{formatDay(SAMPLE_TODAY)}</b>.
        </p>

        <AccessStatus
          key={stateId}
          access={access}
          plansHref={proHref(routes.proAccess(), "plans")}
          onChooseSession={() => {
            void loadSession();
            setSessionShown(true);
            setSessionOpen(true);
          }}
        />
        <AccessLine access={access} />

        <section className="atools pacc__scen" aria-labelledby="pacc-scen-title">
          <h2 id="pacc-scen-title">Session scenarios</h2>
          <p>States the Pro page and the cart handle. Nothing is converted, extended or charged.</p>
          <ul>
            <li>
              <Link className="atool" href={proHref(routes.proAccess(), "plans", "pro-2026-11")}>
                <Lock width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <span className="atool__label">
                  A session that is no longer on sale
                  <small>The November 2026 session: sales ended, so the page asks for another</small>
                </span>
                <ArrowRight className="atool__end" width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link className="atool" href={`${routes.pro()}?duration=3m&from=${encodeURIComponent(routes.proAccess())}#plans`}>
                <Lock width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <span className="atool__label">
                  A link from before sessions
                  <small>An old duration link: never turned into a session</small>
                </span>
                <ArrowRight className="atool__end" width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link className="atool" href={routes.cart()}>
                <Lock width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <span className="atool__label">
                  A saved cart line from before sessions
                  <small>In the cart&rsquo;s prototype scenarios: it asks for a session and blocks checkout</small>
                </span>
                <ArrowRight className="atool__end" width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>
      </div>

      <aside className="atools" aria-labelledby="atools-title">
        <h2 id="atools-title">Study tools with this pass</h2>
        <p>The four Pro benefits and what stays free. Display only: nothing is locked or unlocked here.</p>
        <ul>
          {PRO_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.id] ?? CircleCheck;
            const phase = benefitPhase(benefit);
            return (
              <li key={benefit.id}>
                <button
                  type="button"
                  className="atool"
                  aria-haspopup="dialog"
                  aria-label={`${benefit.title}, ${running ? "included with this pass" : "Pro"}${phase ? `, planned for ${phase}` : ""}: about this benefit`}
                  onPointerEnter={() => void loadInfo()}
                  onClick={() => openInfo({ benefit: benefit.id })}
                >
                  <Icon width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                  <span className="atool__label">
                    {benefit.title}
                    <small>
                      {running ? "Included with this pass" : "Pro"}
                      {phase ? ` · planned · ${phase}` : ""}
                    </small>
                  </span>
                  <span className="atool__end">
                    {running ? (
                      <CircleCheck width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <>
                        <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        Pro
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
          {FREE_TOOLS.map((tool) => {
            const content = (
              <>
                <tool.Icon width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                <span className="atool__label">
                  {tool.label}
                  <small>{tool.sub}</small>
                </span>
                <span className="atool__end">
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </span>
              </>
            );
            return (
              <li key={tool.label}>
                {tool.href ? (
                  <Link href={tool.href} className="atool">
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="atool"
                    aria-haspopup="dialog"
                    aria-label={`${tool.label}, free: about this tool`}
                    onPointerEnter={() => void loadInfo()}
                    onClick={() => tool.info && openInfo(tool.info)}
                  >
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </aside>

      {sessionShown && access ? (
        <SessionDialog key={stateId} open={sessionOpen} onOpenChange={setSessionOpen} access={access} />
      ) : null}
      {infoShown ? (
        <FeatureInfoDialog
          open={info !== null}
          onOpenChange={(open) => {
            if (!open) setInfo(null);
          }}
          target={infoShown}
          from={routes.proAccess()}
          closeLabel="Back to access states"
        />
      ) : null}
    </div>
  );
}
