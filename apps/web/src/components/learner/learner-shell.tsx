"use client";

import { ACCOUNT_SECTIONS, activeAccountSection } from "@/components/account/account-nav";
import { useBoard, useRecentQualification } from "@/context/board-provider";
import { DEFAULT_BOARD_SLUG } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { contextLabel, learnerSubjectHref, resolveSubject, subjectLabel } from "@/data/learner";
import { getTopic } from "@/data/topics";
import { updateProfile } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { Menu as MenuRoot, MenuItem, MenuLabel } from "@papacambridge/ui/menu";
import { ChevronDown } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { ContextDialog } from "./context-dialog";
import { LearnerProvider, useMaybeLearner } from "./learner-context";
import { learnerCrumbs, type LearnerCrumb } from "./nav-config";
import { SessionGate } from "./session-gate";
import { splitSubjects } from "./subject-groups";

const PrototypeStates =
  process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./prototype-states").then((module) => module.PrototypeStates), { ssr: false })
    : null;

/** The settings section a path names, after "Settings" (an order and its receipt name themselves). */
function settingsLabel(path: string): string | null {
  if (/\/orders\/[^/]+\/receipt$/.test(path)) return "Receipt";
  if (/\/orders\/[^/]+$/.test(path)) return "Order";
  const id = activeAccountSection(path);
  return id && id !== "overview" ? (ACCOUNT_SECTIONS.find((section) => section.id === id)?.label ?? null) : null;
}

/** Where the student is: "Dashboard / My subjects / Physics 0625 / Motion", each level a link. */
function useCrumbs(): LearnerCrumb[] {
  const pathname = usePathname() ?? "";
  return learnerCrumbs(pathname, {
    subject: (key) => {
      const subject = resolveSubject(key);
      return subject ? subjectLabel(subject.subject) : null;
    },
    topic: (key, topic) => {
      const subject = resolveSubject(key);
      return subject ? (getTopic(subject.subject, topic)?.name ?? null) : null;
    },
    settings: settingsLabel,
  });
}

/** The subject level of the trail: a menu of the student's other subjects, when there are any. */
function SubjectSwitch({ crumb }: { crumb: LearnerCrumb }) {
  const router = useRouter();
  const { current, others } = splitSubjects(useMaybeLearner());
  const choices = [...current, ...others].filter((subject) => subject.key !== crumb.subjectKey);
  if (!choices.length) return null;
  return (
    <MenuRoot
      align="start"
      trigger={
        <button type="button" className="ltb__switch" aria-label={`Switch subject from ${crumb.label}`}>
          <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <MenuLabel>Switch subject</MenuLabel>
      {choices.map((subject) => (
        <MenuItem key={subject.key} onClick={() => router.push(learnerSubjectHref(subject.key))}>
          <span className="ltb__switch-item">
            <span>{subjectLabel(subject.subject)}</span>
            {others.includes(subject) ? <span className="ltb__switch-ctx">{contextLabel(subject.board, subject.qualification.slug)}</span> : null}
          </span>
        </MenuItem>
      ))}
    </MenuRoot>
  );
}

/** The page's trail, in the page (the site header is the same as everywhere else). */
function Crumbs() {
  const pathname = usePathname();
  const found = useCrumbs();
  // Every page below the dashboard starts its trail there (the profile menu's "Dashboard").
  const crumbs = pathname === routes.learn() ? found : [{ label: "Dashboard", href: routes.learn() }, ...found];
  if (crumbs.length < 2) return null;
  return (
    <nav className="ltb__crumbs lsite__crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index ? (
                <li className="ltb__sep" aria-hidden="true">
                  /
                </li>
              ) : null}
              <li className={last ? "ltb__here" : "ltb__up"}>
                {crumb.href && !last ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
                )}
                {crumb.subjectKey ? <SubjectSwitch crumb={crumb} /> : null}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * One exam board across the site (owner brief, 14 Dec 2026): the header's board is the student's
 * study board. When it changes, the profile follows, keeping the level when the new board offers it
 * (else the level last browsed there, or its only level); a profile with a board and no header
 * board sets the header's.
 */
function BoardSync() {
  const session = useMaybeLearner();
  const { selectedBoardSlug, boardKnown, setBoardSlug } = useBoard();
  const profile = session?.profile ?? null;
  const recent = useRecentQualification(selectedBoardSlug ?? DEFAULT_BOARD_SLUG);
  useEffect(() => {
    if (!boardKnown || !profile) return;
    if (!selectedBoardSlug) {
      if (profile.board) setBoardSlug(profile.board);
      return;
    }
    if (profile.board === selectedBoardSlug) return;
    const offered = getQualifications(selectedBoardSlug);
    const keep = offered.find((q) => q.slug === profile.qualification)?.slug;
    const qualification = keep ?? (recent && offered.some((q) => q.slug === recent) ? recent : offered.length === 1 ? offered[0]!.slug : null);
    updateProfile(profile, { board: selectedBoardSlug, qualification });
  }, [boardKnown, profile, selectedBoardSlug, recent, setBoardSlug]);
  return null;
}

/**
 * The learner area (Phase 1B.1, simplified 14 Dec 2026 by the owner brief): no sidebar, top bar or
 * bottom bar. Every learner page sits under the site's own header and footer, like every other page,
 * and the profile icon in the header leads to the dashboard, purchases and account. The page keeps
 * its trail, the session gate, the study-context dialog and (fixtures only) the prototype states.
 */
export function LearnerShell({ children }: { children: ReactNode }) {
  return (
    <LearnerProvider>
      <div className="lsite">
        <Crumbs />
        <SessionGate>{children}</SessionGate>
        <BoardSync />
        <ContextDialog />
        {process.env.PC_FIXTURES === "1" && PrototypeStates ? <PrototypeStates /> : null}
      </div>
    </LearnerProvider>
  );
}
