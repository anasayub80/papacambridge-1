"use client";

import { AccessStatus } from "@/components/pro/access-status";
import { useTheme } from "@/context/theme-provider";
import { TOOL_RULES, type LearnerToolId } from "@/data/learner-access";
import { contextLabel, SAMPLE_OWNED, SAMPLE_RECENT, subjectLabel } from "@/data/learner";
import { describeAccess, proHref } from "@/data/pro";
import { routes } from "@/lib/routes";
import { useWishlist } from "@/lib/wishlist";
import { ThemeSwitch } from "@papacambridge/ui";
import { Check, CircleCheck } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { useMySubjects } from "./home-dashboard";
import { useLearner, useLearnerUi } from "./learner-context";
import { ActivityRow, EmptyNote, PageHead, PlannedTag, SampleFootnote, Section, SubjectContext } from "./parts";

const ExtendDialog = dynamic(() => import("@/components/pro/extend-dialog").then((module) => module.ExtendDialog), { ssr: false });

/* ---------- My Library ---------- */

const LIBRARY_SECTIONS = [
  { id: "products", label: "My products" },
  { id: "courses", label: "My courses" },
  { id: "saved", label: "Saved" },
  { id: "recent", label: "Recent activity" },
] as const;

/** My Library (foundation): purchases, saved items and recent activity in one place. Phase 1B.5 completes it. */
export function LibraryPage() {
  const { activity, accessState } = useLearner();
  const saved = useWishlist();
  const owned = activity === "sample" ? SAMPLE_OWNED : [];
  const products = owned.filter((item) => item.kind === "product");
  const courses = owned.filter((item) => item.kind === "course");
  const ownedList = (items: typeof owned) => (
    <ul className="lrows">
      {items.map((item) => (
        <li key={item.id} className="lrow">
          <div className="lrow__body">
            <p className="lrow__kind">
              {item.category} · <SubjectContext subjectKey={item.subjectKey} />
            </p>
            <Link className="lrow__title" href={item.href}>
              {item.title}
            </Link>
            <p className="lrow__meta">
              <CircleCheck width={14} height={14} strokeWidth={2} aria-hidden="true" />
              <span>Bought separately (sample) · {item.access}</span>
            </p>
          </div>
          <Link className="btn btn--neutral btn--sm" href={item.openHref}>
            {item.openLabel}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="lpage">
      <PageHead title="My Library" lede="What you've bought, saved and opened recently." />
      <nav className="lpills" aria-label="Library sections">
        {LIBRARY_SECTIONS.map((section) => (
          <a key={section.id} className="pill-link" href={`#${section.id}`}>
            {section.label}
          </a>
        ))}
      </nav>
      {accessState === "expired" && owned.length ? (
        <p className="lnote-line">Pro has ended, and everything you bought separately is still here under its own terms.</p>
      ) : null}
      <div className="lstack">
        <div id="products">
          <Section id="lib-products" title="My products" sample={products.length > 0}>
            {products.length ? (
              ownedList(products)
            ) : (
              <EmptyNote title="No study packs yet" action={<Link className="btn btn--neutral btn--sm" href={routes.products()}>Browse study packs</Link>}>
                Packs you buy appear here. Pro doesn&rsquo;t include them automatically.
              </EmptyNote>
            )}
          </Section>
        </div>
        <div id="courses">
          <Section id="lib-courses" title="My courses" sample={courses.length > 0}>
            {courses.length ? (
              ownedList(courses)
            ) : (
              <EmptyNote title="No courses yet" action={<Link className="btn btn--neutral btn--sm" href={routes.courses()}>Browse courses</Link>}>
                Courses you buy appear here, with your place in each one.
              </EmptyNote>
            )}
          </Section>
        </div>
        <div id="saved">
          <Section id="lib-saved" title="Saved">
            {saved.length ? (
              <ul className="lrows">
                {saved.map((item) => (
                  <li key={item.id} className="lrow">
                    <div className="lrow__body">
                      <p className="lrow__kind">
                        {item.category} · {item.boardCode} · {item.context}
                      </p>
                      <Link className="lrow__title" href={item.href}>
                        {item.title}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyNote title="Nothing saved yet">Use Save on a study pack or course page and it appears here (this tab only).</EmptyNote>
            )}
            <p className="lsec__more">
              <Link href={routes.wishlist()}>Open the full saved list</Link>
            </p>
          </Section>
        </div>
        <div id="recent">
          <Section id="lib-recent" title="Recent activity" sample={activity === "sample"}>
            {activity === "sample" ? (
              <ul className="lacts">
                {SAMPLE_RECENT.map((item) => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </ul>
            ) : (
              <EmptyNote title="No activity yet">Papers, notes and lessons you open will be listed here.</EmptyNote>
            )}
          </Section>
        </div>
      </div>
      <p className="lnote-line">
        Phase 1B.5 adds filters, downloads where rights allow, and full history. Order history and receipts come with account
        settings in Phase 1B.10.
      </p>
      <SampleFootnote />
    </div>
  );
}

/* ---------- PapaCambridge Pro ---------- */

const PRO_TOOLS: readonly { id: LearnerToolId; label: string }[] = [
  { id: "solving-videos", label: "Past-paper solving videos" },
  { id: "revision-videos", label: "Revision and notes videos" },
  { id: "crash-courses", label: "Crash courses" },
  { id: "study-assistant", label: "AI study help: explanations, hints and marking" },
];

/** Pro inside the portal: the sample pass, what Pro covers, what stays when it ends, and manual renewal. */
export function LearnerProPage() {
  const { access, accessState } = useLearner();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const info = describeAccess(access);

  return (
    <div className="lpage">
      <PageHead
        title="PapaCambridge Pro"
        lede="One-time access for a fixed period. It never renews: when it ends you choose whether to buy it again."
      />
      <div className="lsplit lsplit--pro">
        <AccessStatus
          access={access}
          plansHref={proHref(routes.learnPro(), "plans")}
          studyHref={routes.learn()}
          onExtend={() => {
            setShown(true);
            setOpen(true);
          }}
        />
        <div className="lstack">
          <Section id="pro-covers" title="What Pro covers">
            <ul className="lchecks">
              {PRO_TOOLS.map((tool) => {
                const rule = TOOL_RULES[tool.id];
                return (
                  <li key={tool.id}>
                    <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {tool.label}
                      {rule.built === true ? null : <PlannedTag phase={rule.built.phase} />}
                      {rule.note ? <span className="lchecks__note">{rule.note}</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="lsec__lede">
              Owner direction, 9 Dec 2026. Durations, prices, board coverage and other inclusions are not decided.{" "}
              <Link href={proHref(routes.learnPro(), "compare")}>Compare Free and Pro</Link>
            </p>
          </Section>
          <Section id="pro-stays" title="Always yours, with or without Pro">
            <ul className="lchecks">
              <li>
                <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
                <span>Free resources: past papers, the reader and, when it arrives, the MCQ solver</span>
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
            <p className="lsec__lede">Buying Pro doesn&rsquo;t give you separately sold packs or courses.</p>
          </Section>
        </div>
      </div>
      {shown && access ? (
        <ExtendDialog key={accessState} open={open} onOpenChange={setOpen} access={access} mode={info.state === "expired" ? "again" : "extend"} />
      ) : null}
      <SampleFootnote>
        Prototype: the Pro state is a sample from a fixed date (8 Dec 2026). No payment, renewal or entitlement exists; locks and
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
