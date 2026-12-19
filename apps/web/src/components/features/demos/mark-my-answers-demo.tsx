"use client";

import type { MarkMyAnswersDemoSetup } from "@/data/features/mark-my-answers-demo";
import { PaperAnswerDemo } from "./paper-answer-demo";

/*
 * The Mark My Answers page's demonstration (owner brief, 19 Dec 2026, Phase 5: "the approved marking
 * and feedback experience"): a synthetic student's answers, ready to check against the mark scheme,
 * tick and save, with AI Mark Answer showing sample results written in advance for those answers.
 */
export default function MarkMyAnswersDemo({ setup }: { setup: MarkMyAnswersDemoSetup }) {
  return <PaperAnswerDemo setup={setup} mode="Mark your answers" answers={setup.answers} samples={setup.results} />;
}
