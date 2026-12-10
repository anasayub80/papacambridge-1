"use client";

import { OWNED_COURSES } from "@/data/library-fixtures";
import type { VideoViewer } from "@/lib/video/access";
import { useLearnerSession } from "@/lib/learner-state";
import { useMemo } from "react";

const NONE: ReadonlySet<string> = new Set();
/** The sample student's bought courses (sample purchases; new accounts own nothing). */
const PURCHASED: ReadonlySet<string> = new Set(OWNED_COURSES.filter((course) => course.source === "purchase").map((course) => course.courseSlug));
/** The labelled sample of a course included with Pro (not a decision; see library-fixtures). */
const PRO_INCLUDED: ReadonlySet<string> = new Set(OWNED_COURSES.filter((course) => course.source === "pro-included").map((course) => course.courseSlug));

/**
 * Who is watching, for `videoAccess`: null while the tab's session is read (the server render and
 * hydration), so pages show neither a lock nor an open player until it is known. Works inside and
 * outside the learner portal (the reader and the MCQ pages are public).
 */
export function useVideoViewer(): VideoViewer | null {
  const state = useLearnerSession();
  const signedIn = state.status === "ready";
  const accessState = state.status === "ready" ? state.session.accessState : "free";
  const sample = state.status === "ready" && state.session.activity === "sample";
  const loading = state.status === "loading";
  return useMemo(
    () => (loading ? null : { signedIn, accessState, purchased: sample ? PURCHASED : NONE, proIncluded: sample ? PRO_INCLUDED : NONE }),
    [loading, signedIn, accessState, sample],
  );
}
