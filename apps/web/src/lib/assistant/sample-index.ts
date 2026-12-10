/*
 * Which questions have prewritten assistant samples, as a small list pages can read without
 * loading the samples themselves (the assistant loads them when it first answers). A test keeps
 * these in step with `samples/written.ts` (GUIDED) and `marking/samples.ts` (SAMPLE_ANSWERS).
 */

/** Questions with guided steps ("Work through it with me"). */
export const GUIDED_QUESTION_IDS: readonly string[] = ["tq:physics.motion:02", "tq:physics.thermal-physics:04", "tq:physics.motion:05"];

/** Written parts with sample answers to get feedback on, as `questionId#partId`. */
export const FEEDBACK_PARTS: readonly string[] = ["tq:physics.motion:02#a", "tq:physics.thermal-physics:04#a", "tq:physics.motion:05#a"];

export const hasFeedbackSamples = (questionId: string, partId: string) => FEEDBACK_PARTS.includes(`${questionId}#${partId}`);
