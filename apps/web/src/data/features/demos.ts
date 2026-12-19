import { aiUsageDemoSetup } from "./ai-usage-demo";
import type { FeatureDemo } from "./demo-types";
import { mcqDemoSetup } from "./mcq-demo";
import { markMyAnswersDemoSetup } from "./mark-my-answers-demo";
import { writePapersOnlineDemoSetup } from "./write-papers-online-demo";
import { ultraAiReasoningDemoSetup } from "./ultra-ai-reasoning-demo";
import { aiInstructorDemoSetup } from "./ai-instructor-demo";
import { parentGuardianDashboardDemoSetup } from "./parent-guardian-dashboard-demo";
import { annotationDemoSetup } from "./annotation-demo";
import { studyAssistantDemoSetup } from "./study-assistant-demo";
import { flashcardsDemoSetup } from "./flashcards-demo";
import { progressDemoSetup } from "./track-your-progress-demo";
import type { FeatureId } from "./registry";

/** Each AI usage page's level, as the plans name it. */
const AI_LEVELS = {
  "enhanced-ai-usage": "Enhanced AI Usage",
  "higher-ai-usage": "Higher AI Usage Limits",
  "near-unlimited-ai-usage": "Near-Unlimited AI Usage",
} as const;

/**
 * The demonstration a feature page loads, worked out on the server from the synthetic samples (each
 * feature's own `*-demo.ts`). Null when the feature has none, or its sample is missing from this build.
 */
export function featureDemo(id: FeatureId): FeatureDemo | null {
  switch (id) {
    case "mcq-solver": {
      const setup = mcqDemoSetup();
      return setup ? { kind: id, setup } : null;
    }
    case "enhanced-ai-usage":
    case "higher-ai-usage":
    case "near-unlimited-ai-usage": {
      const setup = aiUsageDemoSetup(AI_LEVELS[id]);
      return setup ? { kind: "ai-usage", setup } : null;
    }
    case "track-your-progress": {
      const setup = progressDemoSetup();
      return setup ? { kind: "track-your-progress", setup } : null;
    }
    case "flashcards": {
      const setup = flashcardsDemoSetup();
      return setup ? { kind: "flashcards", setup } : null;
    }
    case "study-assistant": {
      const setup = studyAssistantDemoSetup();
      return setup ? { kind: "study-assistant", setup } : null;
    }
    case "basic-annotation":
    case "full-featured-annotation":
      return { kind: "annotation", setup: annotationDemoSetup() };
    case "parent-guardian-dashboard":
      return { kind: "parent-guardian-dashboard", setup: parentGuardianDashboardDemoSetup() };
    case "ai-instructor":
      return { kind: "ai-instructor", setup: aiInstructorDemoSetup() };
    case "ultra-ai-reasoning":
      return { kind: "ultra-ai-reasoning", setup: ultraAiReasoningDemoSetup() };
    case "write-papers-online": {
      const setup = writePapersOnlineDemoSetup();
      return setup ? { kind: "write-papers-online", setup } : null;
    }
    case "mark-my-answers": {
      const setup = markMyAnswersDemoSetup();
      return setup ? { kind: "mark-my-answers", setup } : null;
    }
    default:
      return null;
  }
}
