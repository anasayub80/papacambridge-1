"use client";

import { AccessStatus } from "@/components/pro/access-status";
import { useTheme } from "@/context/theme-provider";
import { benefitPhase, OWNERSHIP_RULES, PRO_BENEFITS } from "@/data/learner-access";
import { contextLabel, subjectLabel } from "@/data/learner";
import { proHref } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { ThemeSwitch } from "@papacambridge/ui";
import { Check } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { useMySubjects } from "./home-dashboard";
import { useLearner, useLearnerUi } from "./learner-context";
import { PageHead, PlannedTag, SampleFootnote, Section } from "./parts";

const SessionDialog = dynamic(() => import("@/components/pro/session-dialog").then((module) => module.SessionDialog), { ssr: false });

/* ---------- PapaCambridge Pro ---------- */

/** Pro inside the portal: the sample pass, the four benefits, what stays when it ends, and choosing a session. */
export function LearnerProPage() {
  const { access, accessState } = useLearner();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);

  return (
    <div className="lpage">
      <PageHead
        title="PapaCambridge Pro"
        lede="A one-time pass for your exam session. It lasts until that session's date and never renews: when it ends you choose whether to get another."
      />
      <div className="lsplit lsplit--pro">
        <AccessStatus
          access={access}
          plansHref={proHref(routes.learnPro(), "plans")}
          studyHref={routes.learn()}
          onChooseSession={() => {
            setShown(true);
            setOpen(true);
          }}
        />
        <div className="lstack">
          <Section id="pro-covers" title="What Pro includes">
            <ul className="lchecks">
              {PRO_BENEFITS.map((benefit) => {
                const phase = benefitPhase(benefit);
                return (
                  <li key={benefit.id}>
                    <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {benefit.title}
                      {phase ? <PlannedTag phase={phase} /> : null}
                      <span className="lchecks__note">{benefit.summary}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="lsec__lede">
              Owner direction. Board coverage, which written notes and crash courses are included, and AI limits are not
              decided. <Link href={proHref(routes.learnPro(), "compare")}>Compare Free and Pro</Link>
            </p>
          </Section>
          <Section id="pro-stays" title="Always yours, with or without Pro">
            <ul className="lchecks">
              <li>
                <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                <span>Free resources: past papers, the reader, topical past papers and, when it arrives, the MCQ solver</span>
              </li>
              <li>
                <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                <span>Study packs and courses bought separately, under their own terms</span>
              </li>
              <li>
                <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                <span>Your subjects and study history: Pro ending deletes nothing</span>
              </li>
            </ul>
            <p className="lsec__lede">
              {OWNERSHIP_RULES.proIncludesPacks ? "" : "Pro doesn’t include study packs, including topical study packs. "}
              Whether it includes any separately sold course is not decided. Buying Pro doesn&rsquo;t give you separately
              sold packs or courses.
            </p>
          </Section>
        </div>
      </div>
      {shown && access ? (
        <SessionDialog key={accessState} open={open} onOpenChange={setOpen} access={access} closeLabel="Back to Pro" />
      ) : null}
      <SampleFootnote>
        Prototype: the Pro pass is a sample from a fixed date (8 Dec 2026). No payment, renewal or entitlement exists; locks and
        labels are display only.
      </SampleFootnote>
    </div>
  );
}

/* ---------- Settings ---------- */

/** Settings (foundation): appearance and study preferences. Account details, orders and receipts are 1B.10. */
export function SettingsPage() {
  const { account, profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const { preference, setPreference } = useTheme();
  const { current, others } = useMySubjects();
  const subjects = [...current, ...others];

  return (
    <div className="lpage">
      <PageHead title="Settings" lede="Your study preferences and how PapaCambridge looks." />
      <div className="lstack lstack--narrow">
        <Section id="set-appearance" title="Appearance">
          <div className="lset">
            <div className="lset__text">
              <p className="lset__k">Theme</p>
              <p className="lset__v">System follows your device.</p>
            </div>
            <ThemeSwitch preference={preference} onChange={setPreference} label="Settings color theme" />
          </div>
        </Section>
        <Section id="set-study" title="Study preferences">
          <div className="lset">
            <div className="lset__text">
              <p className="lset__k">Exam board and qualification</p>
              <p className="lset__v">
                {profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : "Not chosen"}
              </p>
            </div>
            <button type="button" className="btn btn--neutral btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
              Change
            </button>
          </div>
          <div className="lset">
            <div className="lset__text">
              <p className="lset__k">Subjects</p>
              <p className="lset__v">
                {subjects.length
                  ? subjects.map((s) => subjectLabel(s.subject)).join(", ")
                  : "None yet"}
              </p>
            </div>
            <Link className="btn btn--neutral btn--sm" href={routes.learnSubjects()}>
              Manage
            </Link>
          </div>
          <div className="lset">
            <div className="lset__text">
              <p className="lset__k">Welcome steps</p>
              <p className="lset__v">{profile?.onboarding === "skipped" ? "Skipped. You can run them now." : "Finished."}</p>
            </div>
            <Link className="btn btn--neutral btn--sm" href={routes.learnWelcome(routes.learnSettings())}>
              Run again
            </Link>
          </div>
        </Section>
        <Section id="set-account" title="Account">
          <div className="lset">
            <div className="lset__text">
              <p className="lset__k">Signed in as</p>
              <p className="lset__v">
                {account.name} · {account.email} <span className="tag tag--amber">Demo account</span>
              </p>
            </div>
          </div>
          <p className="lsec__lede">
            Name, email, password, sign-in methods, orders and receipts: <PlannedTag phase="1B.10" />. PapaCambridge only asks for
            your study choices here: no school, phone number or date of birth.
          </p>
        </Section>
      </div>
      <SampleFootnote>Settings in this prototype are kept in this browser tab, except the theme, which this device remembers.</SampleFootnote>
    </div>
  );
}
