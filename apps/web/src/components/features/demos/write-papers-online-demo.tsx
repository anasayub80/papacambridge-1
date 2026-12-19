"use client";

import type { WritePapersOnlineDemoSetup } from "@/data/features/write-papers-online-demo";
import { PaperAnswerDemo } from "./paper-answer-demo";

/*
 * The Write Papers Online page's demonstration (owner brief, 19 Dec 2026, Phase 5: "answering a past
 * paper digitally"): the answer workspace on empty answer boxes, to type working and answers, use the
 * typing tools and move between parts. No AI marking here: that is Mark My Answers.
 */
export default function WritePapersOnlineDemo({ setup }: { setup: WritePapersOnlineDemoSetup }) {
  return <PaperAnswerDemo setup={setup} mode="Answer online" />;
}
