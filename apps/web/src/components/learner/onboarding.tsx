"use client";

import { rememberStudyContext, useBoard, useRecentQualification } from "@/context/board-provider";
import { getBoardBySlug, isBoardSlug, type BoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getQualifications } from "@/data/curriculum";
import { contextLabel, resolveSubject, subjectLabel, type SubjectKey } from "@/data/learner";
import { plural } from "@/data/pro-sessions";
import { isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { learnerProfilesStore, parseProfiles, profileFor, saveProfile } from "@/lib/learner-state";
import { safeNextPath } from "@/lib/next-path";
import { routes } from "@/lib/routes";
import { createTabStore, useHydrated, useTabStore } from "@/lib/tab-store";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { BoardRadios, QualificationRadios } from "./context-dialog";
import { SubjectPicker } from "./subject-picker";

const STEPS = ["board", "qualification", "subjects"] as const;
type Step = (typeof STEPS)[number];
const STEP_TITLES: Record<Step, string> = { board: "Exam board", qualification: "Qualification", subjects: "Subjects" };

/* Choices in progress, kept in this tab so a refresh or Back keeps them. */
interface Draft {
  readonly board: BoardSlug | null;
  readonly qualification: string | null;
  readonly subjects: readonly SubjectKey[];
}
export const LEARNER_DRAFT_KEY = "pc_learner_draft_v1";

function parseDraft(raw: string): Draft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return null;
    const board = isBoardSlug(value.board) ? value.board : null;
    const qualification = board && typeof value.qualification === "string" && getQualification(board, value.qualification) ? value.qualification : null;
    const subjects = Array.isArray(value.subjects)
      ? value.subjects.filter((k): k is string => typeof k === "string" && resolveSubject(k) !== null).slice(0, 60)
      : [];
    return { board, qualification, subjects };
  } catch {
    return null;
  }
}

const draftStore = createTabStore<Draft | null>(LEARNER_DRAFT_KEY, parseDraft, (value) => (value ? JSON.stringify(value) : null));

/** `?next=` for onboarding: a site path that is not an account screen and not onboarding itself. */
function useWelcomeNext(): string | null {
  const next = safeNextPath(useSearchParams().get("next"));
  return next && !next.startsWith(routes.learnWelcome()) ? next : null;
}

/**
 * First-time set-up (Phase 1B.1): exam board, qualification, then subjects, each prefilled from
 * what the student already chose on the public site or earlier, and every step skippable. Nothing
 * else is asked: no school, phone, date of birth or other personal details.
 */
export function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const account = useDemoAccount();
  const profiles = useTabStore(learnerProfilesStore, parseProfiles);
  const stored = useTabStore(draftStore, parseDraft);
  const { boardSlug, hasExplicitSelection } = useBoard();
  const recentQualification = useRecentQualification(boardSlug);
  const next = useWelcomeNext();
  const heading = useRef<HTMLHeadingElement>(null);
  const signedIn = isSignedIn(account);

  const profile = profileFor(account?.email, profiles);
  // Start from the draft, else the saved profile, else what the public site already knows.
  const draft: Draft = stored ?? {
    board: profile?.board ?? (hasExplicitSelection ? boardSlug : null),
    qualification: profile?.qualification ?? (hasExplicitSelection ? recentQualification : null),
    subjects: profile?.subjects ?? [],
  };
  const firstOpen: Step = !draft.board ? "board" : !draft.qualification ? "qualification" : "subjects";
  const asked = params.get("step");
  const step: Step = STEPS.includes(asked as Step) ? (asked as Step) : firstOpen;
  // A step can't be shown before the choices it depends on.
  const shown: Step = step === "subjects" && (!draft.board || !draft.qualification) ? firstOpen : step === "qualification" && !draft.board ? "board" : step;
  const index = STEPS.indexOf(shown);

  useEffect(() => {
    if (hydrated && !signedIn) router.replace(routes.signIn(routes.learnWelcome(next)));
  }, [hydrated, signedIn, next, router]);

  // Move focus to the new step's heading (not on first load: the page's own focus order applies).
  const lastStep = useRef<Step | null>(null);
  useEffect(() => {
    if (lastStep.current && lastStep.current !== shown) heading.current?.focus();
    lastStep.current = shown;
  }, [shown]);

  if (!hydrated || !signedIn || !account) {
    return (
      <div className="lwel" aria-busy="true">
        <p className="sr-only" role="status">
          Loading
        </p>
      </div>
    );
  }

  const setDraft = (change: Partial<Draft>) => draftStore.write({ ...draft, ...change });
  const go = (target: Step) => {
    const search = new URLSearchParams();
    search.set("step", target);
    if (next) search.set("next", next);
    router.push(`${routes.learnWelcome()}?${search.toString()}`, { scroll: true });
  };
  const finish = (onboarding: "done" | "skipped") => {
    saveProfile({ email: account.email, onboarding, board: draft.board, qualification: draft.qualification, subjects: draft.subjects });
    if (draft.board) rememberStudyContext(draft.board, draft.qualification);
    draftStore.write(null);
    router.push(next ?? routes.learn());
  };

  const selected = new Set(draft.subjects);
  const inContext = draft.board && draft.qualification ? draft.subjects.filter((k) => k.startsWith(`${draft.board}/${draft.qualification}/`)) : [];
  const prefilled = !stored && hasExplicitSelection && !profile;

  return (
    <div className="lwel">
      <div className="lwel__card">
        <div className="lwel__top">
          <p className="lwel__count">
            Step {index + 1} of {STEPS.length}
          </p>
          <button type="button" className="lwel__skip" onClick={() => finish("skipped")}>
            Skip for now
          </button>
        </div>
        <ol className="lwel__steps" aria-label="Set-up steps">
          {STEPS.map((item, i) => (
            <li key={item} data-state={i < index ? "done" : i === index ? "current" : "todo"} aria-current={i === index ? "step" : undefined}>
              <span className="lwel__bar" aria-hidden="true" />
              <span className="lwel__label">
                {STEP_TITLES[item]}
                {i < index ? <span className="sr-only"> (done)</span> : null}
              </span>
            </li>
          ))}
        </ol>

        {shown === "board" ? (
          <section aria-labelledby="wel-h">
            <h1 className="lwel__h1" id="wel-h" ref={heading} tabIndex={-1}>
              Which exam board are you studying for?
            </h1>
            <p className="lwel__lede">Your dashboard and subjects follow this. You can switch at any time.</p>
            {prefilled && draft.board ? (
              <p className="lwel__from">
                <Check width={16} height={16} strokeWidth={2} aria-hidden="true" /> We&rsquo;ve kept {getBoardBySlug(draft.board).code}, the board you chose on
                the site.
              </p>
            ) : null}
            <BoardRadios
              value={draft.board}
              name="Exam board"
              onChange={(board) =>
                setDraft({ board, qualification: getQualifications(board).some((q) => q.slug === draft.qualification) ? draft.qualification : null })
              }
            />
            {draft.board ? <p className="lwel__chosen">{getBoardBySlug(draft.board).name}</p> : null}
          </section>
        ) : shown === "qualification" && draft.board ? (
          <section aria-labelledby="wel-h">
            <h1 className="lwel__h1" id="wel-h" ref={heading} tabIndex={-1}>
              Which {getBoardTerms(draft.board).qualificationTerm.toLowerCase()}?
            </h1>
            <p className="lwel__lede">{getBoardTerms(draft.board).displayName}. Choose the one you&rsquo;re preparing for now; you can add others later.</p>
            <QualificationRadios key={draft.board} board={draft.board} value={draft.qualification} onChange={(qualification) => setDraft({ qualification })} name="Qualification" />
          </section>
        ) : draft.board && draft.qualification ? (
          <section aria-labelledby="wel-h">
            <h1 className="lwel__h1" id="wel-h" ref={heading} tabIndex={-1}>
              Which subjects are you taking?
            </h1>
            <p className="lwel__lede">
              {contextLabel(draft.board, draft.qualification)} ·{" "}
              <button type="button" className="lwel__inline" onClick={() => go("board")}>
                Change
              </button>
              . Pick as many as you like, or none for now.
            </p>
            <SubjectPicker
              board={draft.board}
              qualification={draft.qualification}
              selected={selected}
              label="Subjects"
              onToggle={(key, checked) => setDraft({ subjects: checked ? [...draft.subjects.filter((k) => k !== key), key] : draft.subjects.filter((k) => k !== key) })}
            />
            <p className="lwel__picked" aria-live="polite">
              {inContext.length
                ? `${plural(inContext.length, "subject")}: ${inContext.map((k) => {
                    const s = resolveSubject(k);
                    return s ? subjectLabel(s.subject) : k;
                  }).join(", ")}`
                : "No subjects chosen yet."}
            </p>
          </section>
        ) : null}

        <div className="lwel__actions">
          {index > 0 ? (
            <button type="button" className="btn btn--neutral btn--md" onClick={() => go(STEPS[index - 1]!)}>
              <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Back
            </button>
          ) : (
            <span />
          )}
          {shown === "subjects" ? (
            <button type="button" className="btn btn--primary btn--md" onClick={() => finish("done")}>
              {inContext.length ? "Go to my dashboard" : "Continue without subjects"}
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--primary btn--md"
              aria-disabled={(shown === "board" ? !draft.board : !draft.qualification) || undefined}
              onClick={() => {
                if (shown === "board" && draft.board) go("qualification");
                else if (shown === "qualification" && draft.qualification) go("subjects");
              }}
            >
              Continue
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        {(shown === "board" && !draft.board) || (shown === "qualification" && !draft.qualification) ? (
          <p className="lwel__hint">Choose one to continue, or skip for now.</p>
        ) : null}
      </div>
      <p className="lwel__note">
        We only ask for your study choices. Demo: they&rsquo;re kept in this browser tab, not on a server.{" "}
        {next ? (
          <>
            Afterwards you&rsquo;ll go back to <Link href={next}>where you were</Link>.
          </>
        ) : null}
      </p>
    </div>
  );
}
