import type { AiUsageDemoSetup } from "./ai-usage-demo";
import type { McqDemoSetup } from "./mcq-demo";
import type { MarkMyAnswersDemoSetup } from "./mark-my-answers-demo";
import type { WritePapersOnlineDemoSetup } from "./write-papers-online-demo";
import type { UltraAiReasoningDemoSetup } from "./ultra-ai-reasoning-demo";
import type { AiInstructorDemoSetup } from "./ai-instructor-demo";
import type { ParentGuardianDashboardDemoSetup } from "./parent-guardian-dashboard-demo";
import type { AnnotationDemoSetup } from "./annotation-demo";
import type { StudyAssistantDemoSetup } from "./study-assistant-demo";
import type { FlashcardsDemoSetup } from "./flashcards-demo";
import type { ProgressDemoSetup } from "./track-your-progress-demo";

/**
 * A feature page's demonstration: which demo component to load (`components/features/feature-demo-slot.tsx`)
 * and the plain, serializable data the server prepared for it (`demos.ts`). One member per feature with a
 * demonstration; a feature without one has none.
 */
export type FeatureDemo =
  | { readonly kind: "mcq-solver"; readonly setup: McqDemoSetup }
  | { readonly kind: "ai-usage"; readonly setup: AiUsageDemoSetup }
  | { readonly kind: "track-your-progress"; readonly setup: ProgressDemoSetup }
  | { readonly kind: "flashcards"; readonly setup: FlashcardsDemoSetup }
  | { readonly kind: "study-assistant"; readonly setup: StudyAssistantDemoSetup }
  | { readonly kind: "annotation"; readonly setup: AnnotationDemoSetup }
  | { readonly kind: "parent-guardian-dashboard"; readonly setup: ParentGuardianDashboardDemoSetup }
  | { readonly kind: "ai-instructor"; readonly setup: AiInstructorDemoSetup }
  | { readonly kind: "ultra-ai-reasoning"; readonly setup: UltraAiReasoningDemoSetup }
  | { readonly kind: "write-papers-online"; readonly setup: WritePapersOnlineDemoSetup }
  | { readonly kind: "mark-my-answers"; readonly setup: MarkMyAnswersDemoSetup };

export type FeatureDemoKind = FeatureDemo["kind"];
